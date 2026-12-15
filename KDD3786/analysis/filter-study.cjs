// Component sensitivity using a fresh nonlinear solve for each capacitance.
const fs=require('node:fs'),assert=require('node:assert/strict')
const {circuitPlan,makeBoard}=require('../realtime/compile')
const data=require('../KDD3786.json'),solver=require('../transient')
const mod=new WebAssembly.Module(fs.readFileSync(__dirname+'/../realtime/mna.wasm'))
const opt={rate:48000,tone:0,mode:1,style:5,W1:85,W2:85,W3:45,W4:0,W5:50}
const base=data.parts.C23.params.F
const results=[]
for(const ratio of [.5,1,2]){
 data.parts.C23.params.F=base*ratio
 const plan=circuitPlan(data,opt,solver),m=makeBoard(mod,plan)
 const nodes=['PICK','LP','MELODY','V9','RSP']
 const ix=nodes.map(n=>plan.outer.indexOf(n))
 assert(ix.every(k=>k>=0))
 m.press(21)
 const block=new Float32Array(24000*4)
 for(let j=0;j<24000;j++){
  assert(m.render(1))
  const [p,l,y,v,r]=ix.map(k=>m.voltage(k))
  block.set([p,l,y,v-r],4*j)
 }
 fs.writeFileSync(__dirname+'/filter-'+ratio+'.bin',Buffer.from(block.buffer))
 results.push({ratio,F:data.parts.C23.params.F,edges:m.edges(),peak:m.residual()})
}
fs.writeFileSync(__dirname+'/filter-run.json',JSON.stringify({opt,results},null,2))
