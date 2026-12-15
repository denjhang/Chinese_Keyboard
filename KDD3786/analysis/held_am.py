"""Held-note modulation. Each fold holds out one complete press."""
from pathlib import Path
import numpy as np,json,wave
root=Path(__file__).resolve().parent
def load(name):return json.loads((root/(name+'.json')).read_text())
audit=load('contact-audit')
events=audit['events']+[[audit['duration_ms'],0]]
windows=[(a+100,b-100) for (a,k),(b,_) in zip(events,events[1:]) if k and b-a>=300]
assert len(windows)==6
t=np.concatenate([np.arange(a,b,2) for a,b in windows])
groups=[(t>=a)&(t<b) for a,b in windows]
def detrend(x):
 y=x.copy()
 for mask in groups:
  u=t[mask]-t[mask].mean()
  y[mask]-=x[mask].mean(0)+np.outer(u,u@x[mask]/(u@u))
 return y
def envelope(x,sr):
 n=round(sr*.016)
 frames=np.lib.stride_tricks.sliding_window_view(x,n)[np.rint((t-8)*sr/1000).astype(int)]
 h=np.hanning(n)
 z=abs((frames-frames.mean(1,keepdims=True))@(h*np.exp(-2j*np.pi*645*np.arange(n)/sr)))*2/h.sum()
 return 20*np.log10(np.maximum(z,1e-12))
def basis(p):
 return detrend(np.column_stack([np.cos(p),np.sin(p)]))
def cv(y,X):
 pred=np.empty_like(y)
 for g in groups:
  pred[g]=X[g]@np.linalg.lstsq(X[~g],y[~g],rcond=None)[0]
 return float(1-np.sum((y-pred)**2)/np.sum(y*y))
def measure(db,clocks):
 y=detrend(db[:,None])[:,0]
 out=dict(level_dB=float(np.median(db)),depth_dB=float(np.median([np.diff(np.percentile(db[g],[10,90]))[0] for g in groups])))
 for name,X in clocks.items():
  out[name]=dict(cv_R2=cv(y,X),amplitude_dB=float(np.linalg.norm(np.linalg.lstsq(X,y,rcond=None)[0])))
 return out
def phase(x):
 e=(np.flatnonzero((x[:-1]<4.5)&(x[1:]>=4.5))+1)/48
 assert len(e)>=6
 period=np.median(np.diff(e))
 e=np.r_[e[0]-period,e,e[-1]+period]
 return float(1000/period),basis(2*np.pi*np.interp(t,e,np.arange(len(e))))
