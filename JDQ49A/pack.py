from pathlib import Path
import json,numpy as np,base64
load=lambda n:json.loads(Path(n+'.json').read_text())
mat=load('matrix')
patterns=[]
for m in range(4):
    ng,lt=[x for x in mat if x['mode']==m]
    assert ng['pins']==lt['pins']
    assert all(x==ng['pins'][i%4] for i,x in enumerate(ng['pins']))
    pulses=ng['pins'][:4]
    mask=[int(15 in x)+2*int(11 in x) for x in pulses]
    if m<2:
        patterns.append(dict(name=['节奏 I','节奏 II'][m],mask=mask,info=['14 与 15 分开','14 接至 15'][m]+' · 依次触发端子 '+ ' → '.join('+'.join(map(str,x)) for x in pulses)))
    else:assert patterns[m-2]['mask']==mask
assert patterns[0]['mask']!=patterns[1]['mask']
patterns.append(dict(name='等拍练习',mask=[2,0,2,0],info='软件附加节拍器，使用高音打击声。'))
speeds=load('tempo')
hz=[];errors=[]
for ng,lt in zip(speeds[::2],speeds[1::2]):
    assert not ng['lt'] and lt['lt'] and lt['w']==ng['w']
    for x in (ng,lt):
        assert np.max(abs(np.array(x['hz'])*[1,2,4]/x['hz'][0]-1))<.01
    errors.append(float(np.max(abs(np.array(ng['hz'])/lt['hz']-1))*100))
    hz.append([ng['w'],ng['hz'][0]])
assert max(errors)<1
hz.sort()
drums=load('drum')
assert all(0<d['ng'] and d['rmsPct']<10 for d in drums),drums
samples=[]
for x in np.load('drum.npy'):
    # DC block on the recorded voltage, then a short tail fade.
    y=np.empty_like(x);dc=0
    for i,v in enumerate(x):
        dc+=.003*(v-dc)
        y[i]=v-dc
    y[-960:]*=np.linspace(1,0,960)
    samples.append(base64.b64encode(np.rint(y/np.max(abs(y))*30000).astype('<i2')).decode())
data=dict(hz=hz,patterns=patterns)
print(data,errors,drums)
Path('rhythm-report.json').write_text(json.dumps(dict(**data,maxPct=max(errors),drums=drums),indent=2,ensure_ascii=False),encoding='utf8')
Path('beats.js').write_text('const beatData='+json.dumps(dict(**data,samples=samples))+';if(typeof module!=="undefined")module.exports=beatData;')
