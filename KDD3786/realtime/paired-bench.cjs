const fs=require('node:fs'),assert=require('node:assert/strict')
const {circuitPlan,makeBoard}=require('./compile'),solve=require('../transient'),data=require('./archived-board.cjs')
const mods=process.argv.slice(2).map(name=>new WebAssembly.Module(fs.readFileSync(name)))
assert.equal(mods.length,2)
const results=[]
for(const speaker of ['resistor','sealed']){
 const opts={rate:9600,tone:0,style:5,mode:1,W1:85,W2:85,W3:45,W4:0,speaker}
 const p=circuitPlan(data,opts,solve)
 const run=(mod,key)=>{
  const m=makeBoard(mod,p)
  m.reducePitch(1);m.press(key)
  const audio=new Float64Array(3840),times=[]
  const start=m.iterations(0)
  for(let k=0;k<8;k++){
   const t=performance.now(),addr=m.render(240)
   times.push(performance.now()-t)
   assert(addr)
   audio.set(new Float64Array(m.memory.buffer,addr,480),480*k)
  }
  return {audio,ms:times.reduce((a,b)=>a+b),iters:(m.iterations(0)-start)/1920,edges:m.edges(),peak:m.residual()}
 }
 mods.forEach(mod=>run(mod,21))
 for(let key of [1,10,21,28,37,21]){
  let order=results.length%2?[1,0]:[0,1],r=[]
  for(const i of order)r[i]=run(mods[i],key)
  const diff=r[0].audio.map((x,k)=>x-r[1].audio[k])
  const max=Math.max(...diff.map(Math.abs))
  assert.equal(max,0,'output changed')
  assert.equal(r[0].edges,r[1].edges)
  assert.equal(r[0].iters,r[1].iters)
  const error=Math.sqrt(diff.reduce((a,x)=>a+x*x,0)/diff.length)
  results.push({speaker,key,max,error,ms:r.map(t=>t.ms),iters:r.map(t=>t.iters),edges:r.map(t=>t.edges)})
 }
}
console.table(results.map(r=>[r.speaker,r.key,r.max,...r.ms.map(Math.round),...r.iters.map(x=>x.toFixed(1))]))
console.log([0,1].map(i=>results.reduce((s,r)=>s+r.ms[i],0)/results.length))
if(process.env.PAIRED_REPORT)fs.writeFileSync(process.env.PAIRED_REPORT,JSON.stringify(results,null,2))
