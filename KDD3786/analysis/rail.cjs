const fs=require('node:fs'),assert=require('node:assert/strict')
const {circuitPlan,makeBoard}=require('../realtime/compile')
const data=require('../KDD3786.json'),solver=require('../transient')
const mod=new WebAssembly.Module(fs.readFileSync(__dirname+'/../realtime/mna.wasm'))
const audit=require('./contact-audit.json'),meta=require('./paths-factorial.json')
const events=new Map(audit.events.map(([t,k])=>[48*t,k]))
const nodes='VIB CLK3 V9 V8 LSP RSP LOUT LINPUT MO LHI LLO LIN LE'.split(' ')
const cols=nodes.concat(['IC3L','IC4L'])
const subset=process.argv.slice(2)
const acoustic=subset[0]==='--air'
const sweep=subset[0]==='--drive'
const cases=(sweep||acoustic)?[20,40,60,80,95,...(acoustic?[100]:[])].map(W4=>{
 const row=structuredClone(meta.rows.find(r=>r.tag==='base'))
 row.tag=(acoustic?'air':'drive')+W4
 if(acoustic)row.options.speaker='shared'
 row.options.W4=W4
 return row
}):meta.rows
for(const row of cases){
 const {tag,options,changes}=row
 if(!acoustic&&!sweep&&subset.length&&!subset.includes(tag))continue
 const d=structuredClone(data)
 for(const [k,v] of Object.entries(changes))Object.assign(d.parts[k].params,v)
 const plan=circuitPlan(d,options,solver),m=makeBoard(mod,plan)
 const ids=nodes.map(n=>plan.outer.indexOf(n))
 assert(ids.every(i=>i>=0))
 const x=new Float32Array(meta.frames*cols.length)
 const velocity=acoustic?new Float64Array(2*meta.frames):null
 const probes=['QL3','QL4'].map(k=>plan.transistors[k])
 for(let i=0;i<meta.frames;i++){
  if(events.has(i))m.press(events.get(i))
  assert(m.render(1))
  if(acoustic)velocity.set(new Float64Array(m.memory.buffer,m.cones(),2),2*i)
  const off=i*cols.length
  for(let j=0;j<ids.length;j++)x[off+j]=m.voltage(ids[j])
  for(let j=0;j<2;j++){
   const p=probes[j]
   x[off+ids.length+j]=m.transistorProbe(p.fast,p.junction,p.slot,0,1)
  }
 }
 assert(x.every(Number.isFinite)&&m.residual()<=1e-8)
 if(!acoustic&&!sweep)assert.equal(m.edges(),row.edges)
 else assert(Math.abs(m.edges()-row.edges)<100)
 fs.writeFileSync(__dirname+'/rail-'+tag+'.bin',Buffer.from(x.buffer))
 if(acoustic){
  const pa=require('../realtime/render').radiatedPressure(velocity,plan)
  assert(pa.every(Number.isFinite))
  fs.writeFileSync(__dirname+'/pressure-'+tag+'.bin',Buffer.from(pa.buffer))
 }
 console.log(tag,m.edges())
}
