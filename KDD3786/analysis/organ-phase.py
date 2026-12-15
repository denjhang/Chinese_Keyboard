"""Cross-press AM test. No phase reset between held notes, no audio synthesis."""
import json, wave
from pathlib import Path
import numpy as np

root=Path(__file__).resolve().parent
audit=json.loads((root/'contact-audit.json').read_text())
ev=audit['events']+[[audit['duration_ms'],0]]
windows=[(a+100,b-100) for (a,k),(b,_) in zip(ev,ev[1:]) if k and b-a>=300]
assert len(windows)==6
ms=np.concatenate([np.arange(a,b,2) for a,b in windows])
blocks=[np.flatnonzero((ms>=a)&(ms<b)) for a,b in windows]
freq=np.arange(200,3001,2)/100
def remove_trend(x):
    result=x.copy()
    for ix in blocks:
        t=ms[ix]-ms[ix].mean()
        v=x[ix]
        result[ix]=v-v.mean(0)-np.outer(t,t@v/(t@t))
    return result

phase=2*np.pi*np.outer(ms/1000,freq)
basis=np.stack([remove_trend(np.cos(phase)),remove_trend(np.sin(phase))],axis=2)
grams=np.array([np.einsum('tfi,tfj->fij',basis[ix],basis[ix]) for ix in blocks])
def measure(y):
    y=remove_trend(y[:,None])[:,0]
    rhs=np.array([np.einsum('tfi,t->fi',basis[ix],y[ix]) for ix in blocks])
    def fit(g,h):
        beta=np.linalg.solve(g,h[...,None])[...,0]
        return beta,np.einsum('fi,fi->f',beta,h).argmax()
    g,h=grams.sum(0),rhs.sum(0)
    beta,k=fit(g,h)
    cv=np.empty_like(y)
    peaks=[]
    for ix,gi,hi in zip(blocks,grams,rhs):
        b,j=fit(g-gi,h-hi)
        cv[ix]=basis[ix,j]@b[j]
        peaks.append(float(freq[j]))
    def score(p):return round(float(1-((y-p)@(y-p))/(y@y)),5)
    return dict(Hz=float(freq[k]),amplitude_dB=round(float(np.linalg.norm(beta[k])),4),
                fit_R2=score(basis[:,k]@beta[k]),held_out_R2=score(cv),omit_one_Hz=peaks)

check=measure(np.sin(phase[:,635])+.005*ms)
assert check['Hz']==14.7 and check['held_out_R2']>.9999
out=dict(windows_ms=windows,grid_Hz=[2,30,.02],tracks={})
for file in ['contact-stereo','contact-mix_photo','contact-mix_B','contact-mix_off','photo-sealed-pressure','contact-mix_c62','contact-mix_c62-5','contact-mix_transport']:
    with wave.open(str(root/(file+'.wav'))) as w:
        sr=w.getframerate()
        assert w.getsampwidth()==2
        samples=np.frombuffer(w.readframes(w.getnframes()),'<i2').reshape(-1,w.getnchannels()).astype(float)
    n=round(.016*sr)
    h=np.hanning(n)
    carrier=h*np.exp(-2j*np.pi*645*np.arange(n)/sr)
    for label,x in [('mix',samples.mean(1)),*[(str(i),v) for i,v in enumerate(samples.T)]]:
        frames=np.lib.stride_tricks.sliding_window_view(x,n)[np.rint((ms-8)*sr/1000).astype(int)]
        amp=abs((frames-frames.mean(1,keepdims=True))@carrier)
        result=measure(20*np.log10(np.maximum(amp,1e-10)))
        depth=[20*np.log10(np.percentile(amp[ix],90)/np.percentile(amp[ix],10)) for ix in blocks]
        pitches=[]
        ratios=[]
        for a,b in windows:
            v=x[round(a*sr/1000):round(b*sr/1000)]
            spec=abs(np.fft.rfft((v-v.mean())*np.hanning(len(v)),sr*4))
            peak=2480+np.argmax(spec[2480:2681])
            pitches.append(peak/4)
            ratios.append(20*np.log10(spec[peak]/max(spec[620:673])))
        result.update(depth_dB=float(np.median(depth)),H4_Hz=float(np.median(pitches)),
                      H4_H1_dB=round(float(np.median(ratios)),3))
        out['tracks'][file+'/'+label]=result
        if label=='mix':print(file,result)
nominal=json.loads((root/'organ-mix.json').read_text())['mix_photo']
for tag,factor in [('c62',1.03),('c62-5',1.05)]:
    run=json.loads((root/('organ-'+tag+'.json')).read_text())['mix_'+tag]
    assert run['opt']==nominal['opt'] and run['C91_F']==nominal['C91_F']
    assert abs(run['C62_F']-4.7e-6*factor)<1e-14
    assert (root/('contact-mix_'+tag+'.wav')).stat().st_size==44+4*48*audit['duration_ms']
(root/'organ-phase.json').write_text(json.dumps(out,indent=2,allow_nan=False))
