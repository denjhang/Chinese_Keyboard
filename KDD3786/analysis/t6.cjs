const fs=require('node:fs'),assert=require('node:assert/strict')
const {circuitPlan,makeBoard}=require('../realtime/compile')
const {radiatedPressure}=require('../realtime/render')
const board=require('../KDD3786.json'),solver=require('../transient')
const mod=new WebAssembly.Module(fs.readFileSync(__dirname+'/../realtime/mna.wasm'))
const audit=require('./contact-audit.json'),meta=require('./paths-factorial.json')
const events=new Map(audit.events.map(([t,k])=>[48*t,k]))
const nodes='F4 F8 T6 PLUCK MP MG MO ME LINPUT LOUT V9 LSP RSP PICK BRIGHT T3'.split(' ')
const base=meta.rows.find(r=>r.tag==='base')
const options={...base.options,speaker:'shared'}
const rows=[]
for(const [tag,patch] of [['base',{}],['noF8',{R30:1e10}],['noF4',{R28:1e10}],['noAC',{C92:1e-12}],['noVib',{C21:1e-12}]]){
 const d=structuredClone(board)
 for(const [k,v] of Object.entries(base.changes))Object.assign(d.parts[k].params,v)
 for(const [k,v] of Object.entries(patch))d.parts[k].params[k[0]==='C'?'F':'ohm']=v
 const plan=circuitPlan(d,options,solver),m=makeBoard(mod,plan)
 const ids=nodes.map(n=>plan.outer.indexOf(n))
 assert(ids.every(i=>i>=0))
 const x=new Float32Array(meta.frames*nodes.length),velocity=new Float64Array(meta.frames*2)
 for(let i=0;i<meta.frames;i++){
  if(events.has(i))m.press(events.get(i))
  assert(m.render(1))
  velocity.set(new Float64Array(m.memory.buffer,m.cones(),2),2*i)
  for(let j=0;j<ids.length;j++)x[i*ids.length+j]=m.voltage(ids[j])
 }
 const pa=radiatedPressure(velocity,plan)
 assert(pa.every(Number.isFinite)&&x.every(Number.isFinite)&&m.residual()<=1e-8)
 fs.writeFileSync(__dirname+'/t6-'+tag+'.bin',Buffer.from(x.buffer))
 fs.writeFileSync(__dirname+'/t6-'+tag+'.pa',Buffer.from(pa.buffer))
 rows.push({tag,patch,edges:m.edges(),peak:m.residual(),R28:d.parts.R28.params.ohm,R30:d.parts.R30.params.ohm})
 console.log(tag,m.edges())
}
fs.writeFileSync(__dirname+'/t6-meta.json',JSON.stringify({options,nodes,changes:base.changes,rows},null,2))
