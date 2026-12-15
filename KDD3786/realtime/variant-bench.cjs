const fs=require('node:fs'),assert=require('node:assert/strict')
const {makeBoard,circuitPlan}=require('./compile'),board=require('../KDD3786.json'),solver=require('../transient')
// Freeze both sides of this kernel-only comparison before the CLK1 model change.
const mods=['pre-variants','pre-clock-port'].map(id=>new WebAssembly.Module(fs.readFileSync(__dirname+'/'+id+'.wasm')))
const reports=[]
for(const [feedback2A,supplyB] of [[true,false],[false,true],[true,true]]){
 for(const rate of [9600,48000]){
  const plan=circuitPlan(board,{feedback2A,supplyB,rate,candidate2A:true,style:5,mode:1,tone:0,W5:85,W4:100},solver)
  function run(i,blocks){
   const m=makeBoard(mods[i],plan)
   assert.equal(m.specialization(),i?3:3-2*feedback2A-supplyB)
   if(rate===9600)m.reducePitch(1)
   let audio=[],ms=[],size=rate/40
   for(let b=0;b<blocks;b++){
    const start=performance.now()
    if(b===0)m.press(21)
    if(b===4)m.press(15)
    if(b===7)m.press(0)
    const ptr=m.render(size)
    ms.push(performance.now()-start)
    assert(ptr)
    audio.push(Buffer.from(new Uint8Array(m.memory.buffer,ptr,size*16)))
   }
   assert(m.residual()<=1e-8)
   return {audio:Buffer.concat(audio),ms,edges:m.edges(),iters:[m.iterations(0),m.iterations(1)]}
  }
  for(const i of [0,1])run(i,1)
  const times=[[],[]]
  for(const order of [[0,1],[1,0]]){
   const r=[]
   for(const i of order){r[i]=run(i,8);times[i].push(...r[i].ms)}
   assert.equal(r[0].edges,r[1].edges)
   assert.deepEqual(r[0].iters,r[1].iters)
   assert(r[0].audio.equals(r[1].audio),'differing speaker voltage')
  }
  const avg=times.map(a=>a.reduce((s,x)=>s+x)/a.length)
  console.log(feedback2A,supplyB,rate,avg,avg[0]/avg[1])
  reports.push({feedback2A,supplyB,rate,avg_ms:avg,speedup:avg[0]/avg[1],overruns:times.map(a=>a.filter(x=>x>25).length),times})
 }
}
fs.writeFileSync(__dirname+'/variant-bench.json',JSON.stringify(reports,null,2))
