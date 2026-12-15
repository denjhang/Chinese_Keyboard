const fs=require('node:fs'),assert=require('node:assert/strict'),path=require('node:path')
const {circuitPlan,makeBoard}=require('../realtime/compile'),data=require('../KDD3786.json'),solve=require('../transient')
const mod=new WebAssembly.Module(fs.readFileSync(path.join(__dirname,'../realtime/mna.wasm')))
const options={tone:0,mode:1,style:5,W1:85,W2:85,W3:45,W4:0,W5:50,rate:48000,speaker:'shared'}
const base=data.parts.R11.params.ohm
function metrics(rows,r){
 const a=rows.filter(x=>x[0]>.005&&x[0]<=.035)
 const avg=f=>a.reduce((s,x)=>s+f(x),0)/a.length
 const rms=i=>Math.sqrt(avg(x=>x[i]**2))
 return {V9:avg(x=>x[1]),V8:avg(x=>x[2]),drop:avg(x=>x[1]-x[2]),mA:1000*avg(x=>(x[1]-x[2])/r),SP2:rms(3),SP1:rms(4),
 edges:rows.filter((x,i)=>i&&x[5]>4.5&&rows[i-1][5]<=4.5).length}
}
const results=[]
for(const [label,k] of [['low',.95],['nom',1],['high',1.05]]){
 const ohm=data.parts.R11.params.ohm=base*k
 const file=path.join(__dirname,'../spice/r11-'+label)
 assert.equal(+fs.readFileSync(file+'.cir','utf8').match(/^R11 V9 V8 (.+)$/m)[1],ohm)
 const ref=fs.readFileSync(file+'.dat','utf8').trim().split(/\r?\n/).slice(1).map(s=>s.trim().split(/\s+/).map(Number))
 assert.equal(ref.length,17501)
 const plan=circuitPlan(data,options,solve),m=makeBoard(mod,plan)
 const rail=['V9','V8'].map(n=>plan.outer.indexOf(n))
 assert(rail.every(i=>i>=0))
 const rows=[]
 let residual=0
 for(let i=0;i<1680;i++){
  if(i===48)m.press(21)
  const ptr=m.render(1)
  assert(ptr)
  residual=Math.max(residual,m.residual())
  rows.push([(i+1)/48000,...rail.map(j=>m.voltage(j)),...new Float64Array(m.memory.buffer,ptr,2),new Float64Array(m.memory.buffer,m.probes(),2)[0]])
 }
 const spice=metrics(ref,ohm),wasm=metrics(rows,ohm)
 // Audio-rate sampling misses narrow CLK1 pulses. Use accepted oscillator crossings.
 const sampledEdges=wasm.edges
 wasm.edges=m.edges()
 const delta=Object.fromEntries(Object.keys(spice).map(n=>[n,wasm[n]-spice[n]]))
 results.push({ohm,residual,spice,wasm,delta,sampledEdges})
 console.log(ohm,spice.edges,wasm.edges,wasm.V8,spice.V8,delta.SP1,delta.SP2,residual)
}
fs.writeFileSync(path.join(__dirname,'r11.json'),JSON.stringify({options,key:21,windowMs:[5,35],results},null,2))
for(const {wasm,spice,delta,residual} of results){
 assert(residual<=1e-8)
 assert(spice.edges>0&&Math.abs(delta.edges)<=1)
 assert(Math.abs(delta.V8)<.005&&Math.abs(delta.drop)<.003)
 for(const n of ['SP1','SP2'])assert(Math.abs(delta[n])<.025*spice[n]&&wasm[n]>0)
}
const swing=engine=>results[0][engine].V8-results[2][engine].V8
assert(swing('spice')>.02&&Math.abs(swing('spice')-swing('wasm'))<.001)
