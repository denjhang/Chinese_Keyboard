from sweep import *
import csv,subprocess,base64,re
groups=json.loads(re.search(r'const banks=(\[.*?\])\nconst tones',Path('model.js').read_text(encoding='utf8'),re.S)[1])
assert sorted(sum(groups,[]))==list(range(49))
def ladder(k,deck):
    g=next(i for i,group in enumerate(groups) if k in group)
    group=groups[g]
    rb=[20000,24000,30000,36000,68000][g]
    base=setting(group[0])[1]
    lines=[f'* CZ1 B{g+1} key {k+1} / active series path, estimated ohms',f'Rbase b2 wiper {rb}',f'RW{2*g+1} wiper tap0 {base-rb}']
    assert 0<base-rb<10000,(g,base)
    for i,n in enumerate(group[1:],1):
        if i>group.index(k):break
        dr=setting(n)[1]-setting(group[i-1])[1]
        assert dr>0
        lines.append(f'Rkey{n+1} tap{i-1} tap{i} {dr}')
    lines.append(f'Vkey{int(k+1)} reg tap{group.index(k)} 0')
    assert abs(sum(float(l.split()[-1]) for l in lines[1:])-setting(k)[1])<1e-6
    return deck.replace('R3 reg b2 '+str(setting(k)[1]),'\n'.join(lines))
preview='--preview' in sys.argv
data=[];checks=[];rows=[];windows=[];inputs=[];targets=[];sustained=[]
def period(x):
    # Last four periods only. Each pair includes a complete suboctave cycle.
    v=x[4096:].reshape(2,-1)
    v=(v-v.mean(axis=1,keepdims=True)).mean(axis=0)
    return v.round(7).tolist()
for k in range(49):
    f,r=setting(k)
    deck=circuit(r,k<12,duration=.024+8/f,full=True)
    tag=hashlib.sha256(deck.encode()).hexdigest()
    path=root/('%02d'%k)
    files=[path.with_suffix('.'+key+'.npz') for key in ('ng','lt')]
    if preview and not all(p.exists() for p in files):continue
    ng,ltx=[np.load(p) for p in files]
    latePath=path.with_suffix('.late.npz')
    if preview and not latePath.exists():continue
    late=np.load(latePath)
    lateDeck=circuit(r,k<12,duration=.205+8/f,full=True)
    assert str(late['tag'])==hashlib.sha256(lateDeck.encode()).hexdigest()
    if preview and any(str(x['tag'])!=tag for x in (ng,ltx)):continue
    assert path.with_suffix('.cir').read_text()==deck
    for a in (ng,ltx):
        assert str(a['tag'])==tag
        assert np.max(abs(a['hz']*2**np.arange(len(a['hz']))/a['hz'][0]-1))<.01
        assert np.isfinite(a['hz']).all()
    cross=100*np.max(abs(ltx['hz']/ng['hz']-1))
    checks.append([k+1,r,f,*ng['hz'],*([''] if k<12 else []),*ltx['hz'],*([''] if k<12 else []),cross])
    signals=[]
    # Align the two windows once per key, preserving phase between timbres.
    anchor=lambda x:np.asarray(period(x['y0']))+np.asarray(period(x['y2']))
    corr=np.fft.irfft(np.fft.rfft(anchor(ng))*np.conj(np.fft.rfft(anchor(late))))
    shift=int(np.argmax(corr))
    for m in range(4):
        y='y'+str(m)
        ref=ng[y][4096:].std()
        assert ref>.005
        v=ng['out'+str(m)]
        initial=v[0]-ng[y][0]
        attack=v-initial
        assert abs(attack).max()<2
        encode=lambda a:base64.b64encode(np.rint(a*16000).astype('<i2')).decode()
        loop=np.roll(period(late['out'+str(m)]),shift)
        heard=np.roll(period(late[y]),shift)
        offset=(v[-1]-ng[y][-1]-initial)-(loop[0]-heard[0])
        signals.append([loop.tolist(),heard.tolist(),encode(attack),encode(ng[y]),offset])
        sustained.append([k+1,m,late['hz'][2],late[y].std(),late[y][:4096].std(),late[y][4096:].std(),shift])
        inputs.append(np.r_[ng['hz'][2],v[0]-ng[y][0],v])
        targets.append(ng[y])
        rms=ltx[y][4096:].std()
        rows.append([k+1,m,ng['hz'][2],ref,ltx['hz'][2],rms,cross,100*abs(rms/ref-1)])
        windows.append([k+1,m,ng[y].std(),ng[y][:4096].std(),ref,ng[y][-2048:].std(),ltx[y].std()])
    expanded=ladder(k,deck)
    assert 'Vkey' in expanded
    data.append(dict(key=k,r=r,hz=ng['hz'].tolist(),signals=signals,deck=expanded))
assert data
np.array(inputs,dtype='<f8').tofile(root/'input.bin')
subprocess.run(['node','port.cjs'],check=True)
solved=np.fromfile(root/'output.bin','<f8').reshape(len(rows),8192)
port=[]
for row,y,z in zip(rows,targets,solved):
    port.append([*row[:2],y.std(),z.std(),100*abs(z.std()/y.std()-1),100*np.sqrt(np.mean((y-z)**2))/y.std()])
lfo=json.loads(Path('lfo.json').read_text())
assert abs(lfo[1]/lfo[0]-1)<.05
bankPath='active/preview.js' if preview else 'active-bank.js'
Path(bankPath).write_text('const activeData='+json.dumps(dict(lfo=lfo,keys=data),separators=(',',':')))
subprocess.run(['node','active-check.cjs',bankPath],check=True)
raw=np.fromfile(root/'rt.bin','<f4').reshape(len(rows),24000)
for row,y,window,steady in zip(rows,raw,windows,sustained):
    # Estimate fundamental by phase progression of two separated windows.
    target=row[2]
    t=np.arange(8400)/48000
    w=np.hanning(len(t))*np.exp(-2j*np.pi*target*t)
    a,b=np.dot(w,y[7200:15600]),np.dot(w,y[15600:])
    assert min(abs(a),abs(b))>1
    freq=target+np.angle(b/a*np.exp(-2j*np.pi*.175*target))/(.35*np.pi)
    expected=440*2**((row[0]-1-33)/12)
    freq+=round((expected-freq)*.175)/.175
    # Also check a free spectral peak to catch phase wrapping or octave mistakes.
    z=y[7200:]
    spec=abs(np.fft.rfft(z*np.hanning(len(z)),48000))
    assert abs(np.argmax(spec)-target)<max(2,.01*target),(row,np.argmax(spec))
    size=float(z.std())
    start=y[:round(8*48000/expected)]
    window.extend([size,100*abs(size/window[2]-1),float(start.std()),100*abs(start.std()/window[2]-1)])
    row.extend([freq,size,abs(1200*np.log2(freq/target)),100*abs(size/row[3]-1)])
    steady.extend([freq,size,abs(1200*np.log2(freq/steady[2])),100*abs(size/steady[3]-1)])
def write(name,header,items):
    if preview:name='preview-'+name
    with open(root/name,'w',newline='') as file:
        writer=csv.writer(file);writer.writerow(header.split());writer.writerows(items)
write('divide.csv','key R_ohm ideal ng1 ng2 ng4 ng8 lt1 lt2 lt4 lt8 maxPct',checks)
write('paths.csv','key mode ngHz ngV ltHz ltV maxHzPct rmsPct rtHz rtV cents steadyVsEarlyPct',rows)
write('sustain.csv','key mode lateHz lateV first4V last4V phaseSamples rtHz rtV cents rtPct',sustained)
write('windows.csv','key mode ng8 ngFirst4 ngLast4 ngLast2 lt8 rtV sustainedVsNg8Pct rt8 rt8Pct',windows)
write('port.csv','key mode ng8 wasm8 rmsPct nrmsePct',port)
err=np.column_stack([np.array(rows)[:,[6,7]],np.array(sustained)[:,[-2,-1]]])
report=dict(keys=len(data),paths=len(rows),maxima=err.max(axis=0).tolist(),lfo=lfo,**json.loads((root/'perf.json').read_text()))
report['sustainedVsNg8Pct']=max(x[-3] for x in windows)
report['allEightRmsPct']=max(x[-1] for x in windows)
report['initialisedPortRmsPct']=max(x[-2] for x in port)
report['initialisedPortWavePct']=max(x[-1] for x in port)
report['excluded']=196-len(rows)
report['lateDriftPct']=max(100*abs(x[4]/x[5]-1) for x in sustained)
print(report,flush=True)
print([rows[j] for j in np.argmax(err,axis=0)],flush=True)
if not preview:
    assert len(rows)==196 and np.all(err<[1,10,10,5]) and report['initialisedPortRmsPct']<5
    assert report['allEightRmsPct']<5
    assert report['seconds']<report['audioSeconds'] and report['chordSeconds']<2
    (root/'report.json').write_text(json.dumps(report,indent=2))
