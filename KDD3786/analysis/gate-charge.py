"""Independent cycle integrals at Q91 emitter. Measured voltages are simulation traces."""
from pathlib import Path
import json,numpy as np
root=Path(__file__).resolve().parent
def load(p):return json.loads(p.read_text(encoding='utf8'))
p=load(root.parent/'KDD3786.json')['parts']
assert {k for k,v in p.items() if 'ME' in v['nets']}=={'Q91','C91','R92'}
m=load(root/'gate-trace.json')
c=m['C91_F']
r=p['R92']['params']['ohm']
deck=(root.parent/'spice/gate-reference.cir').read_text().splitlines()
assert f'C91 ME zC91 {c}' in deck and f'R92 ME MG {r}' in deck
def cycles(rate,vib,me,mg):
    edges=np.flatnonzero((vib[1:]>=4.5)&(vib[:-1]<4.5))+1
    rows=[]
    def charge(i,j):
        y=(me[i:j+1]-mg[i:j+1])/r
        return float((y[:-1]+y[1:]).sum()*.5e6/rate)
    for i,j in zip(edges,edges[1:]):
        assert .055<(j-i)/rate<.07
        start=i+round(.002*rate)
        end=j-round(.001*rate)
        before=i-round(.001*rate)
        if before<0:continue
        q=charge(start,end)
        loss=c*(me[start]-me[end])*1e6
        gain=c*(me[start]-me[before])*1e6
        rows.append(dict(start_ms=i*1000/rate,period_ms=(j-i)*1000/rate,
          before_V=me[before],after_V=me[start],end_V=me[end],
          R92_uC=q,C91_loss_uC=loss,residual_pct=100*(q-loss)/loss,
          inferred_Q91_uC=gain+charge(before,start),
          tau_ms=(end-start)*1000/rate/np.log(me[start]/me[end])))
    return dict(cycles=rows,median={k:float(np.median([x[k] for x in rows])) for k in rows[0]})
v=dict(zip(m['nodes'],np.fromfile(root/'gate-trace.bin','<f4').reshape(m['frames'],-1).astype(float).T))
t,b,e,g=np.loadtxt(root.parent/'spice/gate-reference.dat',skiprows=1,usecols=(0,1,2,3)).T
assert np.max(abs(np.diff(t)-1e-5))<1e-10
out=dict(C91_F=c,R92_ohm=r,spice=cycles(100000,b,e,g),wasm=cycles(48000,v['VIB'],v['ME'],v['MG']))
for name in ('spice','wasm'):
    result=out[name]
    print(name,len(result['cycles']),result['median'])
    result['maxResidual_pct']=max(abs(row['residual_pct']) for row in result['cycles'])
    assert result['maxResidual_pct']<.1
assert len(out['spice']['cycles'])==7 and len(out['wasm']['cycles'])==71
paired=out['wasm']['cycles'][:7]
out['first7MedianDelta']={key:float(np.median([w[key]-s[key] for w,s in zip(paired,out['spice']['cycles'])]))
    for key in ('tau_ms','period_ms','after_V','C91_loss_uC')}
assert abs(out['first7MedianDelta']['tau_ms'])<1
print(out['first7MedianDelta'])
out['singleKey']={}
for sr in (48000,96000,192000):
    run=cycles(sr,*np.fromfile(root/f'gate-charge-{sr}.bin','<f8').reshape(-1,3).T)
    assert len(run['cycles'])==7
    delta={k:float(np.median([w[k]-s[k] for w,s in zip(run['cycles'],out['spice']['cycles'])]))
           for k in out['first7MedianDelta']}
    print(sr,delta)
    out['singleKey'][sr]=dict(run,medianDelta=delta)

out['adaptive']=load(root/'gate-cost.json')+load(root/'gate-cost-live.json')
for row in out['adaptive']:
    sr,target=row['rate'],row['target']
    run=cycles(sr,*np.fromfile(root/f'gate-charge-{sr}-{target}.bin','<f8').reshape(-1,3).T)
    assert len(run['cycles'])==7
    row['delta']={k:float(np.median([w[k]-s[k] for w,s in zip(run['cycles'],out['spice']['cycles'])]))
                  for k in out['first7MedianDelta']}
    row['maxVoltageError']=max(abs(w['after_V']-s['after_V']) for w,s in zip(run['cycles'],out['spice']['cycles']))
    print(sr,target,row['steps'],round(row['ms']),row['delta']['after_V'],row['maxVoltageError'])
cases={(r['rate'],r['target']):r for r in out['adaptive']}
for sr in (9600,12000,24000,48000):
    base,fine=cases[sr,0],cases[sr,768000]
    assert base['edges']==fine['edges'] and fine['residual']<=1e-8
    assert fine['maxVoltageError']<min(.12,.3*base['maxVoltageError'])
    assert fine['steps']<1.3*base['steps']
assert cases[48000,3072000]['maxVoltageError']<cases[48000,768000]['maxVoltageError']
out['workerBlocks']=load(root/'gate-cost-worker.json')
assert len(out['workerBlocks'])==8
(root/'gate-charge.json').write_text(json.dumps(out,indent=2,allow_nan=False))
