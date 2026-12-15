import json,subprocess,tempfile
import numpy as np
from harmonics import root,load,wins,analyze
reference=load('amp-colour')['reference']
def metrics(r):
    return [r['H8_H4_dB'],r['H8_H4_AM'],r['depth'][3],r['relative'][3]]
with tempfile.TemporaryDirectory() as tmp:
    cases=json.loads(subprocess.check_output(['node',str(root/'reflection.cjs'),tmp]))
    for i,c in enumerate(cases):
        x=np.fromfile(tmp+'/'+str(i)+'.bin','<f4')
        assert np.isfinite(x).all() and len(x)==216000
        rows=np.array([metrics(analyze(x,48000,645.5/4,16.12,[w])) for w in wins])
        e=abs(rows-reference)
        c.update(presses=rows.tolist(),median=np.median(rows,0).tolist(),train=float(e[::2].mean()),test=float(e[1::2].mean()))
assert len(cases)==54
out=dict(metrics=load('amp-colour')['metrics'],reference=reference,cases=cases)
for flag,name in enumerate(['direct','image']):
    sub=cases[flag::2]
    best=min(sub,key=lambda c:c['train'])
    out[name]=dict(index=cases.index(best),minimum=np.min([c['median'] for c in sub],0).tolist(),maximum=np.max([c['median'] for c in sub],0).tolist())
    print(name,best['opts'],best['median'],best['train'],best['test'],out[name])
out['pairsImproved']=sum(b['test']<a['test'] for a,b in zip(cases[::2],cases[1::2]))
print(out['pairsImproved'])
(root/'reflection.json').write_text(json.dumps(out,indent=2,allow_nan=False))
