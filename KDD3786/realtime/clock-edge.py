"""Compare loaded CMOS pin transitions and speaker outputs on identical windows."""
from pathlib import Path
import json
import numpy as np
root=Path(__file__).resolve().parent
a=np.loadtxt(root.parent/'spice/clock-edge.dat',skiprows=1)
def crossings(t,v,rising=False):
    positive=v>0
    ix=np.flatnonzero((positive[1:]!=positive[:-1]) & (positive[1:] if rising else True))
    return t[ix]-(t[ix+1]-t[ix])*v[ix]/(v[ix+1]-v[ix])
def stats(x):
    return dict(median=float(np.median(x)),p95abs=float(np.percentile(abs(x),95)),rms=float(np.mean(x*x)**.5))
def comparison(est,ref):
    n=min(len(est),len(ref))
    delta=(est[:n]-ref[:n])*1e6
    return dict(count=len(est),reference=len(ref),absolute_us=stats(delta),interval_us=stats(np.diff(delta)))
t=a[:,0]
clk=crossings(t,a[:,1]-a[:,2]/2,True)
pins=['F8','F4','F2','F1']
ref={name:crossings(t,a[:,i+3]-a[:,2]/2) for i,name in enumerate(pins)}
delay={}
for i,name in enumerate(pins):
    index=2**i
    delay[name]=stats((ref[name]-clk[index-1::index])*1e6)
rms=[]
for v in a[:,-2:].T:
    x=np.interp(np.arange(5000,40000)/1e6,t,v)
    rms.append(float(np.sqrt(np.mean(x*x))))
print('reference',len(clk),rms,delay)
rows=[]
for run in json.loads((root/'clock-edge-raw.json').read_text()):
    y=np.array(run.pop('output'))
    ts=(np.arange(len(y))+1)/run['rate']
    events=np.array(run.pop('edges'))
    if run['mode']:run['crossings']=comparison(events,clk)
    run['pins']={name:comparison(crossings(ts,y[:,i+3]-y[:,2]/2),ref[name]) for i,name in enumerate(pins)}
    run['matchedGrid']={}
    for i,name in enumerate(pins):
        sampled=crossings(ts,np.interp(ts,t,a[:,i+3]-a[:,2]/2))
        actual=crossings(ts,y[:,i+3]-y[:,2]/2)
        run['matchedGrid'][name]=comparison(actual,sampled)
        assert abs(len(actual)-len(ref[name]))<=1
    assert run['residual']<=1e-8
    run['rmsErrorPct']=(100*(np.array(run['rms'])/rms-1)).tolist()
    print(run['rate'],run['mode'],[round(run['pins'][k]['interval_us']['rms'],2) for k in pins],np.round(run['rmsErrorPct'],2))
    rows.append(run)
assert len(rows)==10 and len(clk)==99
assert rows[5]['pins']['F2']['interval_us']['rms']<rows[4]['pins']['F2']['interval_us']['rms']
(root/'clock-edge.json').write_text(json.dumps(dict(clkCount=len(clk),pinDelay_us=delay,rms=rms,rows=rows),indent=2,allow_nan=False))
