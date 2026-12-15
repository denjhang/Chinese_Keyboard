const fs=require('node:fs'),assert=require('node:assert/strict')
const {circuitPlan,makeBoard}=require('./compile'),{renderContacts}=require('./render')
const data=require('../KDD3786.json'),solve=require('../transient')
const wasm=new WebAssembly.Module(fs.readFileSync(__dirname+'/mna.wasm'))
const settings={rate:48000,tone:0,style:5,mode:1}
const plan=(capProbe,opt={})=>circuitPlan(data,{...settings,...opt,capProbe},solve)
const caps=Object.values(data.parts).filter(p=>p.id.startsWith('C'))
const slots=new Set()
const check=makeBoard(wasm,plan(''))
check.press(21)
assert(check.render(512))
for(const p of caps){
 const a=plan(p.id),{slot,fast,nets}=a.probe
 const e=a.components.filter(c=>c[0]===fast&&c[1]===1)[slot]
 assert(Math.abs(e[5]/p.params.F-1)<1e-10)
 assert.equal(e[6],p.params.ESR)
 const names=fast?['B12','B13','KEY','OSC','LIMIT','CLK1','G','VS','DIV']:[...a.outer,'G']
 assert.deepEqual([names[e[2]],names[e[3]]],nets)
 const v=check.capacitorProbe(fast,slot,0),i=check.capacitorProbe(fast,slot,1)
 assert(Number.isFinite(v+i))
 if(!fast){
  assert.equal(i,check.capCurrent(slot))
  assert(Math.abs(v-(check.voltage(e[2])-check.voltage(e[3])))<1e-10,p.id)
 }
 slots.add(fast+':'+slot)
}
assert.equal(slots.size,caps.length)
assert.throws(()=>plan('CR2',{ampBuild:'right'}),/CR2/)
const events=[[0,21],[512,0],[660,18]]
for(const opt of [{},{cuts:['MELODY'],ampBuild:'both',feedback2A:true,candidate2A:true}]){
 const base=renderContacts(wasm,plan('',opt),events,1024)
 for(const id of ['C13','C91','CL1','CR3']){
  const a=plan(id,opt),take=renderContacts(wasm,a,events,1024)
  assert.deepEqual(take.samples,base.samples)
  assert.deepEqual(take.trace,base.trace)
  const m=makeBoard(wasm,a),{values,fast,nets}=take.capture
  const read=n=>n==='G'?0:m.voltage(a.outer.indexOf(n))
  for(let i=0;i<1024;i++){
   for(const [frame,key] of events)if(i===frame)m.press(key)
   assert(m.render(1))
   if(!fast)assert(Math.abs(values[i*3]-(read(nets[0])-read(nets[1])))<1e-12)
   assert(values[i*3+2]>=(fast?a.setup.at(-1):1))
  }
 }
}
console.log('PASS',slots.size,'capacitor stamps, signed terminal probes, audio and trace invariance')
