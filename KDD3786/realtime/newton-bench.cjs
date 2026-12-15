const fs=require('node:fs'),assert=require('node:assert/strict')
const {makeBoard,circuitPlan}=require('./compile'),board=require('../KDD3786.json'),solver=require('../transient')
const mod=new WebAssembly.Module(fs.readFileSync(__dirname+'/mna.wasm'))
const report=[]
for(const [rate,tone,speaker] of [[9600,0,'resistor'],[9600,0,'sealed'],[9600,3,'resistor'],[48000,0,'resistor']]){
 const plan=circuitPlan(board,{rate,tone,speaker,style:5,mode:1,feedback2A:true,candidate2A:true,W4:100,W5:85},solver)
 function run(local,n){
  const m=makeBoard(mod,plan)
  m.localNewton(local)
  if(rate===9600)m.reducePitch(1)
  const initial=m.iterations(0),times=[],samples=[[],[]]
  for(let b=0;b<n;b++){
   const start=performance.now()
   if(b===0)m.press(21)
   if(b===4)m.press(15)
   if(b===7)m.press(0)
   const p=m.render(rate/40)
   times.push(performance.now()-start)
   assert(p)
   const x=new Float64Array(m.memory.buffer,p,rate/20)
   for(let i=0;i<x.length;i++)samples[i%2].push(x[i])
  }
  assert(m.residual()<=1e-8)
  return {samples,stats:{times,edges:m.edges(),steps:m.acceptedSteps(),iters:m.iterations(0)-initial,residual:m.residual()}}
 }
 for(const i of [0,1])run(i,2)
 const a=run(0,8),b=run(1,8)
 const rms=x=>Math.sqrt(x.reduce((s,v)=>s+v*v,0)/x.length)
 const diff=a.samples.map((x,i)=>{
  const y=b.samples[i],d=x.map((v,j)=>v-y[j])
  return {rms_V:[rms(x),rms(y)],diff_V:rms(d),max_V:Math.max(...d.map(Math.abs))}
 })
 const row={rate,tone,speaker,baseline:a.stats,local:b.stats,diff}
 console.log(rate,tone,speaker,...[a,b].map(r=>[r.stats.iters,r.stats.steps,r.stats.edges,r.stats.times.reduce((a,b)=>a+b)/8]),diff)
 report.push(row)
}
fs.writeFileSync(__dirname+'/newton-bench.json',JSON.stringify(report,null,2))
