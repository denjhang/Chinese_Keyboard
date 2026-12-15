// Compare terminal samples, clock probes, motion and node voltages with the
// archived pre-optimization engine. Only topology-dependent code has changed.
const fs=require('node:fs'),assert=require('node:assert/strict'),crypto=require('node:crypto')
const {circuitPlan,makeBoard}=require('./compile'),solve=require('../transient'),data=require('./archived-board.cjs')
const binaries=['before-pass','after-pass'].map(f=>fs.readFileSync(__dirname+'/'+f+'.wasm'))
const mods=binaries.map(b=>new WebAssembly.Module(b))
const hash=b=>crypto.createHash('sha256').update(b).digest('hex')
const cases=[]
let samples=0,values=0
for(let j=0;j<12;j++){
 const opt={rate:j<6?9600:48000,tone:j%6,mode:j%2,style:(j*5+3)%6,W1:85,W2:85,W3:45,W4:j%2?80:0,
  speaker:['resistor','free','sealed'][j%3]}
 const board=structuredClone(data)
 if(j%2)board.parts.C91.params.F=5e-7
 if(j===10)board.parts.R22.params.ohm*=2
 const plan=circuitPlan(board,opt,solve)
 const pair=mods.map(mod=>makeBoard(mod,plan))
 for(const m of pair){
  assert.equal(m.specialization(),3)
  m.reducePitch(+(j<6))
 }
 const keys=[0,...Array.from({length:j<6?7:3},(_,k)=>1+(7*j+k)%37),0]
 for(const key of keys){
  const size=(key?15:5)*opt.rate/1000
  const v=pair.map(m=>{
   m.press(key)
   const ptr=m.render(size)
   assert(ptr)
   const read=a=>new Float64Array(m.memory.buffer,a,2*size)
   return Float64Array.from([...read(ptr),...read(m.probes()),...(plan.speakers.length?read(m.cones()):[]),
    ...plan.outer.map((_,i)=>m.voltage(i)),m.edges(),m.iterations(0),m.iterations(1)])
  })
  assert(v[1].every(Number.isFinite))
  const mismatch=v[1].findIndex((x,k)=>!Object.is(x,v[0][k]))
  assert.equal(mismatch,-1,'case '+j+' key '+key+' index '+mismatch)
  samples+=size;values+=v[1].length
 }
 assert(pair[1].residual()<=1e-8)
 cases.push({opt,keys,edges:pair[1].edges(),residual:pair[1].residual()})
}
console.log('PASS',samples,'frames',values,'identical scalar values')
fs.writeFileSync(__dirname+'/kernel-regression.json',JSON.stringify({sha256:binaries.map(hash),samples,values,cases},null,2))
