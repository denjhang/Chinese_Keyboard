const fs=require('node:fs'),assert=require('node:assert/strict')
const {circuitPlan,makeBoard}=require('./compile'),{renderContacts}=require('./render')
const data=require('../KDD3786.json'),solve=require('../transient')
const mod=new WebAssembly.Module(fs.readFileSync(__dirname+'/mna.wasm'))
const opts={tone:0,style:5,mode:1,rate:48000,W4:85}
const plan=o=>circuitPlan(data,{...opts,...o},solve)
const trans=Object.values(data.parts).filter(p=>p.id.startsWith('Q'))
let residual=0
for(const settings of [{},{cuts:['MELODY'],ampBuild:'both',feedback2A:true,candidate2A:true}]){
 const p=plan(settings),m=makeBoard(mod,p)
 assert.equal(Object.keys(p.transistors).length,trans.length)
 m.press(21)
 for(let n=0;n<100;n++){
  assert(m.render(12))
  for(const part of trans){
   const {fast,junction,slot}=p.transistors[part.id]
   let sum=0
   for(let pin=0;pin<3;pin++){
    const v=m.transistorProbe(fast,junction,slot,pin,0)
    const i=m.transistorProbe(fast,junction,slot,pin,1)
    assert(Number.isFinite(i+v),part.id)
    if(!fast)assert.equal(v,m.voltage(p.outer.indexOf(part.nets[pin])))
    sum+=i
   }
   residual=Math.max(residual,Math.abs(sum))
  }
 }
 const events=[[0,21],[256,0]]
 const base=renderContacts(mod,p,events,512)
 for(const bjtProbe of ['Q12.B','Q13.E','Q91.C','Q92.B','QL4.C']){
  const take=renderContacts(mod,plan({...settings,bjtProbe}),events,512)
  assert.deepEqual(take.samples,base.samples)
  assert.equal(take.capture.id,bjtProbe)
 }
}
assert(residual<1e-12)
console.log('PASS',trans.length,'transistors, max terminal sum (A)',residual)
