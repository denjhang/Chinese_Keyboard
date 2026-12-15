"""Fixed-time harmonic envelopes across five filmed release/reattack pairs."""
from organ_measure import root, audit, np, json, wave, load
from hashlib import sha256

gaps=[(a,b) for (a,k),(b,n) in zip(audit['events'],audit['events'][1:]) if not k and n]
assert len(gaps)==5 and all(b-a==100 for a,b in gaps)
offset=np.arange(-90,200,5)
centers=np.array([a for a,b in gaps])[:,None]+offset
freq=[645,1290]

def profile(x,rate):
    # 20 ms window, 5 ms hop. A 10 ms guard prevents mixing contact states.
    n=round(rate*.020)
    idx=np.rint(centers*rate/1000-n/2).astype(int)
    assert idx.min()>=0 and idx.max()+n<=len(x)
    frames=np.lib.stride_tricks.sliding_window_view(x,n)[idx]
    w=np.hanning(n)
    ac=frames-((frames*w).sum(-1)/w.sum())[...,None]
    out={}
    for f in freq:
        c=w*np.exp(-2j*np.pi*f*np.arange(n)/rate)
        amp=2*abs(np.einsum('ijk,k->ij',ac,c))/w.sum()
        pre=np.median(amp[:,offset<=-10],axis=1)
        assert np.all(pre>0)
        db=20*np.log10(np.maximum(amp/pre[:,None],1e-6))
        bands={}
        for name,a,b in [('release',10,40),('gap',60,90),('attack',110,140),('held',160,190)]:
            values=np.median(db[:,(offset>=a)&(offset<=b)],axis=1)
            bands[name]=dict(median_dB=float(np.median(values)),each_dB=values.tolist())
        out[str(f)]=dict(pre=pre.tolist(),curves_dB=db.tolist(),bands=bands)
    return out

def compare(a,b):
    result={}
    for f in map(str,freq):
        delta=np.array(a[f]['curves_dB'])-b[f]['curves_dB']
        amp=lambda p:10**(np.array(p[f]['curves_dB'])/20)
        linear=abs(amp(a)-amp(b))*100
        result[f]=dict(median_abs_dB=float(np.median(abs(delta))),
                       p90_abs_pct_pre=float(np.percentile(linear,90)),
                       quiet_p90_abs_pct_pre=float(np.percentile(linear[:,(offset>=10)&(offset<=90)],90)),
                       p90_abs_dB=float(np.percentile(abs(delta),90)),
                       band_delta_dB={k:v['median_dB']-b[f]['bands'][k]['median_dB']
                                      for k,v in a[f]['bands'].items()})
    return result

def main():
    with wave.open(str(root/'contact-reference.wav')) as w:
        assert w.getsampwidth()==2
        x=np.frombuffer(w.readframes(w.getnframes()),'<i2').reshape(-1,w.getnchannels()).mean(1)/32768
        rec=profile(x,w.getframerate())
    result=dict(video=audit['video'],start_s=audit['start'],gaps_ms=gaps,offset_ms=offset.tolist(),
                reference=rec,runs={})
    result['pressure']={}
    for case in ('free','sealed','shared'):
        with wave.open(str(root/f'photo-{case}-pressure.wav')) as w:
            assert w.getsampwidth()==2 and w.getnchannels()==2 and w.getframerate()==48000
            y=np.frombuffer(w.readframes(w.getnframes()),'<i2').reshape(-1,2).mean(1)/32768
        assert len(y)==216000
        air=profile(y,48000)
        result['pressure'][case]=dict(mono=air,recording_delta=compare(air,rec))
        print(case,np.round([z['median_dB'] for z in air['645']['bands'].values()],2))
    meta=load('paths-factorial')
    for row in meta['rows']:
        tag=row['tag']
        path=root.parent/'spice'/('paths-'+tag+'.dat')
        ok=path.with_suffix('.ok')
        if not ok.exists():continue
        hashes=[sha256(p.read_bytes()).hexdigest() for p in (path.with_suffix('.cir'),path)]
        assert ok.read_text().split()==hashes
        with path.open() as fp:
            assert fp.readline().lower().split()[3:7]==['v(v9)','v(v8)','v(lsp)','v(rsp)']
            t,v,l,r=np.loadtxt(fp,usecols=(0,3,5,6),unpack=True)
        assert len(t)>=meta['frames'] and np.max(abs(t*48000-np.arange(len(t))))<.001
        wasm=np.fromfile(root/('rail-'+tag+'.bin'),'<f4').reshape(meta['frames'],15)
        run=result['runs'][tag]=dict(hashes=hashes)
        for side,p,i in [('L',l,4),('R',r,5)]:
            sp=profile((v-p)[1:],48000)
            rt=profile(wasm[:,2].astype(float)-wasm[:,i],48000)
            run[side]=dict(ngspice=sp,wasm=rt,solver_error=compare(rt,sp),
                           recording_delta=compare(sp,rec))
            print(tag,side,'645 Hz',np.round([z['median_dB'] for z in sp['645']['bands'].values()],2),
                  'solver median/p90 dB',np.round([run[side]['solver_error']['645'][k] for k in ('median_abs_dB','p90_abs_dB')],2))
    assert 'base' in result['runs']
    print('recording',np.round([z['median_dB'] for z in rec['645']['bands'].values()],2))
    (root/'contact-edges.json').write_text(json.dumps(result,allow_nan=False,indent=1))

if __name__=='__main__':
    main()
