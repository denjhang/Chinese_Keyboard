const fs=require('node:fs'),assert=require('node:assert/strict')
const {circuitPlan,makeBoard}=require('../realtime/compile')
const data=require('../KDD3786.json'),solver=require('../transient')
const mod=new WebAssembly.Module(fs.readFileSync(__dirname+'/../realtime/mna.wasm'))
const audit=require('./contact-audit.json')
const {opt,C91_F}=require('./organ-mix.json').mix_photo
const nodes='VIB CLK3 TRIG ME MO PLUCK V9 LSP RSP'.split(' ')
const frames=audit.duration_ms*48, events=new Map(audit.events.map(([t,k])=>[48*t,k]))
assert.equal(opt.rate,48000)
const rows=[]
for(const [tag,patch,cap] of [['base',{}],['tempo',{W3:25}],['vib',{W5:25}],['isolate',{},1e-12],['switch',{mode:0}]]){
 const d=structuredClone(data)
 d.parts.C91.params.F=C91_F
 if(cap)d.parts.C21.params.F=cap
 const options={...opt,...patch}
 const plan=circuitPlan(d,options,solver),m=makeBoard(mod,plan)
 const ids=nodes.map(n=>plan.outer.indexOf(n))
 assert(ids.every(i=>i>=0))
 const x=new Float32Array(frames*ids.length)
 for(let i=0;i<frames;i++){
  if(events.has(i))m.press(events.get(i))
  assert(m.render(1))
  for(let j=0;j<ids.length;j++)x[i*ids.length+j]=m.voltage(ids[j])
 }
 assert(x.every(Number.isFinite)&&m.residual()<=1e-8)
 fs.writeFileSync(__dirname+'/causal-'+tag+'.bin',Buffer.from(x.buffer))
 rows.push({tag,options,C91_F,C21_F:d.parts.C21.params.F,edges:m.edges(),residual:m.residual()})
 console.log(tag,m.edges())
}
fs.writeFileSync(__dirname+'/causal-meta.json',JSON.stringify({frames,nodes,rows},null,2))
