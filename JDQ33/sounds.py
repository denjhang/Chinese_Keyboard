from burst import *
import base64,hashlib
with open('measurements.csv') as h:
    pitch=[float(r['div4']) for r in csv.DictReader(h) if r['voice']=='2']
def render(x):
    assert x['time'][-1]>=.144999
    t=.005+np.arange(6720)/48000
    return np.interp(t,x['time'],x['j9'])
def soundpath(s):
    return root/(hashlib.sha256(s.encode()).hexdigest()[:18]+'.npy')
def one(n):
    i,k=n
    s=burst(i,pitch[k])
    p=soundpath(s)
    if not p.exists():np.save(p,render(simulate(s,'j9')))
    return np.load(p)
def group(i):
    freqs=pitch if i else [pitch[14]]
    s=burst(i,1)
    s=s.replace('0.999998 2.0','{1/fr-2u} {2/fr}').replace('0.499998 1.0','{.5/fr-2u} {1/fr}')
    assert '{2/fr}' in s and '{1/fr}' in s
    s=s.replace('.tran ',('.step param fr list '+' '.join(map(str,freqs)) if i else '.param fr='+str(freqs[0]))+'\n.tran ')
    deck=dialect(s,'j9')
    p=root/f'burst-{i}-lt.cir'
    out=soundpath(deck)
    p.write_text(deck)
    if not out.exists():
        with tempfile.TemporaryDirectory(prefix='jdq33-') as d:
            q=Path(d)/'burst.cir'
            q.write_text(deck)
            hidden([str(lt),'-b',str(q)],q.parent)
            if not q.with_suffix('.raw').exists():raise ValueError(q.with_suffix('.log').read_text(errors='replace')[:1000])
            x=readraw(q.with_suffix('.raw'))
            parts=np.split(np.arange(len(x['time'])),np.where(np.diff(x['time'])<0)[0]+1)
            assert len(parts)==len(freqs)
            np.save(out,[render({n:a[j] for n,a in x.items()}) for j in parts])
    print('LT',i,flush=True)
    return np.load(out)
def build():
    jobs=[(0,14)]+[(i,k) for i in [1,2] for k in range(32)]
    for i in range(3):(root/f'burst-{i}-ng.cir').write_text(burst(i,pitch[14]))
    with concurrent.futures.ThreadPoolExecutor(3) as pool:
        refs=[pool.submit(group,i) for i in range(3)]
        data=[one(n) for n in jobs]
        ltdata=np.concatenate([r.result() for r in refs])
    clips=[];result=[]
    for (i,k),x,y in zip(jobs,data,ltdata):
        rms=100*abs(y.std()/x.std()-1)
        corr=np.corrcoef(x,y)[0,1]
        scale=max(abs(x))/32760
        pcm=np.rint(x/scale).astype('<i2')
        err=100*abs((pcm*scale).std()/x.std()-1)
        result.append([i,k+1,pitch[k]/(2 if i==1 else 1) if i else 0,x.std(),y.std(),rms,corr,err])
        clips.append([scale,base64.b64encode(pcm).decode()])
    np.savetxt('bursts.csv',result,delimiter=',',fmt='%.9g',header='kind,key,driveHz,ngRms,ltRms,rmsPct,correlation,pcmRmsPct',comments='')
    print('burst',np.max(np.array(result)[:,5],axis=0),min(r[6] for r in result))
    assert len(clips)==65 and all(v[5]<10 and v[6]>.95 and v[7]<5 and v[3]>.001 for v in result)
    Path('beats.js').write_text('globalThis.beatClips='+json.dumps(clips,separators=(',',':'))+';\n')
if __name__=='__main__':build()
