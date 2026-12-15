"""Structural sensitivity audit. This does not establish audible or electrical correctness."""
from pathlib import Path
import json,subprocess,sys,csv,collections
root=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(root/'spice'))
from full import generate
data=json.loads((root/'KDD3786.json').read_text(encoding='utf8'))
parts=data['parts']
js="""
const {circuitPlan}=require('./realtime/compile'),solver=require('./transient'),data=require('./KDD3786.json')
const out={}
for(const speaker of ['resistor','shared']){
 function compile(){
  const p=circuitPlan(data,{speaker,rate:48000,key:21,tone:0,style:5,mode:1},solver)
  return JSON.stringify([p.components,p.setup,p.ladder,p.speakers,p.mutualK,p.pulse,p.rb,p.taps])
 }
 const base=compile()
 for(const [id,p] of Object.entries(data.parts)){
  out[id]??=[]
  for(const [k,v] of Object.entries(p.params)){
   if(typeof v!=='number'||out[id].includes(k))continue
   p.params[k]=v===0?1e-12:v*1.01
   if(compile()!==base)out[id].push(k)
   p.params[k]=v
  }
 }
}
console.log(JSON.stringify(out))
"""
rt=json.loads(subprocess.check_output(['node','-e',js],cwd=root))
sp={id:[] for id in parts}
for speaker in ('resistor','shared'):
    baseline=generate(parts=parts,speaker=speaker)
    for id,p in parts.items():
        for k,v in p['params'].items():
            if type(v) not in (float,int) or k in sp[id]:continue
            p['params'][k]=v*1.01 if v else 1e-12
            if generate(parts=parts,speaker=speaker)!=baseline:sp[id].append(k)
            p['params'][k]=v
counts=collections.defaultdict(collections.Counter)
with (root/'analysis/coverage.csv').open('w',encoding='utf-8-sig',newline='') as f:
    w=csv.writer(f)
    w.writerow(['位号','功能','标称','网络','图示坐标','图B定位','实拍坐标字段','ngspice改变','实时编译改变','ngspice未响应','实时未响应','参数来源','备注'])
    for id,p in parts.items():
        keys={k for k,v in p['params'].items() if type(v) in (float,int)}
        photo=[k for k in ('toneMount','gateMount','rearMount','photoFootprint') if p.get(k)]
        tab=counts[p['block']]
        for t in [tab,counts['总计']]:
            t.update(n=1,at=int(bool(p.get('at'))),photo=int(bool(photo)),sp=int(bool(sp[id])),rt=int(bool(rt[id])),both=int(bool(sp[id] and rt[id])),num=len(keys),common=len(set(sp[id])&set(rt[id])))
        miss=[','.join(sorted(keys-set(d[id]))) for d in (sp,rt)]
        if any(miss):print(id,miss)
        w.writerow([id,p['block'],p['value'],' '.join(p['nets']),p.get('at'),p.get('placement'),','.join(photo),','.join(sp[id]),','.join(rt[id]),*miss,p['params'].get('source'),p.get('note')])
for b,c in counts.items():print(b,*c.values())
print(collections.Counter(p.get('placement') for p in parts.values()).most_common(8))
print('Q',len([id for id in parts if id.startswith('Q')]),'wire pairs',sum(all(j.get('toneRearPixels') or j.get('rearPixels') or [None]) for j in data['jumpers']))
