"""Measure harmonic-specific gain modulation, separating common gain from colour."""
from pathlib import Path
import json
import numpy as np
root=Path(__file__).resolve().parent
def load(tag):return json.loads((root/(tag+'.json')).read_text())
a=load('contact-audit')
ev=a['events']+[[a['duration_ms'],0]]
wins=[(s+100,e-100) for (s,k),(e,_) in zip(ev,ev[1:]) if k]
assert len(wins)==6
def analyze(x,sr,f0,gate,windows=wins):
    n=round(.032*sr)
    h=np.hanning(n)
    f=f0*np.arange(1,9)
    carriers=h[:,None]*np.exp(-2j*np.pi*np.outer(np.arange(n)/sr,f))*2/h.sum()
    rows=[]
    for start,end in windows:
        t=np.arange(start,end,4)/1000
        z=np.lib.stride_tricks.sliding_window_view(x,n)[np.rint(t*sr-n/2).astype(int)]
        amp=abs((z-z.mean(1,keepdims=True))@carriers)
        db=20*np.log10(np.maximum(amp,1e-14))
        design=np.column_stack([np.ones(len(t)),t-t.mean(),np.cos(2*np.pi*gate*t),np.sin(2*np.pi*gate*t)])
        beta=np.linalg.lstsq(design,db,rcond=None)[0]
        mod=beta[2]+1j*beta[3]
        def depth(y):return np.percentile(y,90,axis=0)-np.percentile(y,10,axis=0)
        rows.append(dict(level=beta[0],AM=abs(mod),depth=depth(db),colourAM=abs(mod-mod[0]),
                         H8_H4_dB=beta[0,7]-beta[0,3],H8_H4_AM=abs(mod[7]-mod[3]),
                         H8_H4_depth=depth(db[:,7]-db[:,3]),
                         colourDepth=depth(db-db[:,0,None]),relative=beta[0]-beta[0,0]))
    return {k:np.round(np.median([r[k] for r in rows],axis=0),4).tolist() for k in rows[0] if k!='level'}
