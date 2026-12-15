"""Measure the two independent clock contributions to the 645 Hz envelope."""
from pathlib import Path
import json
import numpy as np
root=Path(__file__).resolve().parent
source=json.loads((root/'clock-isolation.json').read_text())
rate=source['opt']['rate']
def envelope(x):
    n=round(rate*.016)
    h=np.hanning(n)
    i=np.arange(rate//4,len(x)-n,rate//500)
    y=np.lib.stride_tricks.sliding_window_view(x,n)[i]
    return (i+n/2)/rate,abs((y-y.mean(axis=1,keepdims=True))@(h*np.exp(-2j*np.pi*645*np.arange(n)/rate)))*2/h.sum()
def measure(x,clock):
    t,y=envelope(x)
    A=np.column_stack([np.ones(len(t)),*[f(2*np.pi*clock[k]['Hz']*t)
        for k in ['VIB','CLK3'] for f in (np.cos,np.sin)]])
    b=np.linalg.lstsq(A,y,rcond=None)[0]
    return dict(mean_V=y.mean(),VIB_pct=100*np.hypot(*b[1:3])/b[0],
                CLK3_pct=100*np.hypot(*b[3:])/b[0],residual_pct=100*np.std(y-A@b)/b[0])
for i,row in enumerate(source['rows']):
    me,mo,left,right=np.fromfile(root/f'isolate-{i}.f32','<f4').astype(float).reshape(-1,4).T
    clock=row['clocks']
    def delays(ref):
        # Offset to the nearest rising edge. Do not count a missing edge as a match.
        d=np.subtract.outer(clock['ME']['edges'],clock[ref]['edges'])
        return np.min(abs(d),axis=1)*1000/rate
    row['nearest_ms']={k:float(np.median(delays(k))) for k in ['VIB','CLK3']}
    row['outputs']={k:measure(x,clock) for k,x in [('MO',mo),('L',left),('R',right),('mix',(left+right)/2)]}
    print(row['change'],row['nearest_ms'],*[tuple(round(r[k],2) for k in ['VIB_pct','CLK3_pct','residual_pct']) for r in row['outputs'].values()])
(root/'clock-transfer.json').write_text(json.dumps(source,indent=2,allow_nan=False))
labels=['基准','W3 15%','W5 25%','K2 另一档','K4 黑管']
table=[]
for name,row in zip(labels,source['rows'],strict=True):
    table.append([name,*[round(row['clocks'][k]['Hz'],3) for k in ['CLK3','VIB','ME']],
                  *[round(row['outputs'][s][k+'_pct'],2) for s in ['MO','L','R'] for k in ['VIB','CLK3']]])
(root/'clock-table.js').write_text('document.getElementById("clockRows").innerHTML='+
    json.dumps(''.join('<tr>'+''.join('<td>'+str(c)+'</td>' for c in r)+'</tr>' for r in table))+';')
