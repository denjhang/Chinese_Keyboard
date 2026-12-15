const fs=require('node:fs'),assert=require('node:assert/strict')
const {circuitPlan,makeBoard}=require('./compile'),solve=require('../transient'),data=require('../KDD3786.json')
const mod=new WebAssembly.Module(fs.readFileSync(__dirname+'/mna.wasm'))
const nodes='F2 GD GB GQ HB CB CE CC CHBUS MELODY V9 LSP RSP'.split(' ')
assert.equal(data.parts.C46.params.F,1e-6)
for(const rate of [48000,192000])for(const [scale,bv] of [[1,0],[.5,0],[1,5],[1,6],[1,7]]){
 data.parts.Q43.params.BVEBO=bv
 const tag=bv?'-eb'+bv:scale===1?'':'-half'
 let maxBase=0
 data.parts.C46.params.F=scale*1e-6
 const plan=circuitPlan(data,{rate,tone:0,mode:1,style:5,W1:85,W2:85,W3:45,W4:0,W5:50,edgeMode:true},solve)
 const m=makeBoard(mod,plan),ids=nodes.map(n=>plan.outer.indexOf(n))
 assert(ids.every(i=>i>=0))
 const samples=new Float64Array(rate*.18*ids.length)
 for(let i=0;i<rate*.18;i++){
  if(i===rate*.001)m.press(21)
  if(i===rate*.04)m.press(0)
  assert(m.render(1))
  const {fast,junction,slot}=plan.transistors.Q43
  const [c,b,e]=[0,1,2].map(pin=>m.transistorProbe(fast,junction,slot,pin,1))
  assert(Math.abs(c+b+e)<1e-12)
  maxBase=Math.max(maxBase,-b)
  ids.forEach((id,j)=>samples[i*ids.length+j]=m.voltage(id))
 }
 assert(samples.every(Number.isFinite)&&m.residual()<=1e-8)
 console.log(rate,scale,bv,m.edges(),m.residual(),maxBase)
 if(bv===5)assert(maxBase>1e-4)
 fs.writeFileSync(__dirname+'/pump'+tag+rate+'.bin',Buffer.from(samples.buffer))
}
