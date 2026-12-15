"""Direct paths only. Sweep geometry without changing wiring or gains."""
from organ_measure import root,measure,windows,load,np,json,wave
from itertools import product
def read(name):
    with wave.open(str(root/(name+'.wav'))) as w:
        assert w.getnchannels()==2 and w.getframerate()==48000
        return np.frombuffer(w.readframes(w.getnframes()),'<i2').reshape(-1,2)/32767
cfg=load('mic-pair')['cfg']
def propagation(x,oa):
    # Vectorised four-path free-field transfer with the same delay kernel.
    span=cfg['span']
    offset,distance,width=oa
    y=np.zeros_like(x)
    for m,s in product(range(2),repeat=2):
        r=np.hypot(distance,offset+(m-.5)*width-(s-.5)*span)
        d=r*48000/343
        n=int(d)
        f=d-n
        for k,g in enumerate([-f*(1-f)*(2-f)/6,(1+f)*(1-f)*(2-f)/2,(1+f)*f*(2-f)/2,-(1+f)*f*(1-f)/6]):
            shift=n+k-1
            y[shift:,m]+=x[:-shift,s]*(g/r)
    return y
def stats(y):
    changes=[]
    for a,b in windows:
        v=y[a*48:b*48]
        z=np.fft.rfft((v-v.mean(0))*np.hanning(len(v))[:,None],192000,axis=0)
        def band(lo,hi):
            q=z[4*lo:4*hi+1]
            return 10*np.log10(np.sum(abs(q.sum(axis=1))**2)/np.sum(abs(q).sum(axis=1)**2))
        changes.append(band(620,670)-band(155,168))
    return dict(delta=float(np.median(changes)),holds=changes)
x=read('photo-sealed-pressure')*load('photo-contacts')['results']['sealed']['scales']['pressure']
recorded=read('mic-pair')[:len(x)]*load('mic-pair')['scale']
standard=propagation(x,[cfg[k] for k in ('offset','distance','width')])
err=float(np.max(abs(recorded-standard)))
assert err<=load('mic-pair')['scale']/65534+1e-10
result=[]
for offset,distance,width in product([-.4,-.2,0,.2,.4],[.3,.6,1,1.5],[.02,.09,.18,.3]):
    y=propagation(x,[offset,distance,width])
    result.append(dict(offset=offset,distance=distance,width=width,**stats(y)))
ref=load('stereo-loss')['contact-stereo']['median']['band_delta']
metrics=measure(recorded.mean(axis=1),48000)['median']
report=dict(reference=ref,standard=stats(recorded),metrics=metrics,error_Pa=err,positions=result)
print(ref,report['standard'],metrics,err,min(r['delta'] for r in result),max(r['delta'] for r in result))
(root/'mic-study.json').write_text(json.dumps(report,allow_nan=False,indent=2))
