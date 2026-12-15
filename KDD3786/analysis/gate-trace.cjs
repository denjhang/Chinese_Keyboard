// Full-board, single run through the six key closures. Only probes are added.
const fs=require('node:fs'),assert=require('node:assert/strict')
const {circuitPlan,makeBoard}=require('../realtime/compile')
const data=require('../KDD3786.json'),solver=require('../transient')
const mod=new WebAssembly.Module(fs.readFileSync(__dirname+'/../realtime/mna.wasm'))
const audit=require('./contact-audit.json')
const {opt,C91_F}=require('./organ-mix.json').mix_photo
data.parts.C91.params.F=C91_F
const plan=circuitPlan(data,opt,solver),m=makeBoard(mod,plan)
const nodes='VIB CLK3 TRIG ME PLUCK MP MG MO MW LINPUT V9 LSP RSP LIN LE LLO LB LHI LOUT'.split(' ')
const ids=nodes.map(n=>plan.outer.indexOf(n))
assert(ids.every(id=>id>=0))
const frames=audit.duration_ms*48
const rows=new Float32Array(frames*ids.length)
const events=new Map(audit.events.map(([t,key])=>[t*48,key]))
for(let i=0;i<frames;i++){
 if(events.has(i))m.press(events.get(i))
 assert(m.render(1))
 for(let j=0;j<ids.length;j++)rows[i*ids.length+j]=m.voltage(ids[j])
}
assert(rows.every(Number.isFinite))
assert.equal(m.edges(),require('./organ-mix.json').mix_photo.edges)
fs.writeFileSync(__dirname+'/gate-trace.bin',Buffer.from(rows.buffer))
fs.writeFileSync(__dirname+'/gate-trace.json',JSON.stringify({opt,C91_F,nodes,frames,peak:m.residual(),edges:m.edges()},null,2))
