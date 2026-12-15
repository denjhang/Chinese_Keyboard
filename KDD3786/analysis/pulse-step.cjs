const fs=require('node:fs'),assert=require('node:assert/strict')
const {makeBoard,circuitPlan}=require('../realtime/compile')
const board=require('../KDD3786.json'),solve=require('../transient')
const mod=new WebAssembly.Module(fs.readFileSync(__dirname+'/../realtime/mna.wasm'))
const {config,ng}=require('./bjt-compare-transport.json')
const [W1,W2,W3,W4,W5]=config.knobs
const rate=48000,n=(config.ms-1)*48
const plan=circuitPlan(board,{...config,W1,W2,W3,W4,W5,rate},solve)
const {junction,slot,fast}=plan.transistors.Q91
assert(!fast)
const rows=[]
for(const factor of [1,4,16,64]){
 const m=makeBoard(mod,plan)
 assert(m.render(48))
 const first=m.acceptedSteps()
 assert(m.followPulse(plan.outer.indexOf('VIB'),junction,slot,1/(rate*factor)))
 m.press(config.key)
 let sum=0,peak=0
 const sp=[[],[]]
 for(let i=0;i<n;i++){
  const ptr=m.render(1)
  assert(ptr)
  const c=m.transistorProbe(0,junction,slot,0,1)
  sum+=c*c;peak=Math.max(peak,Math.abs(c))
  const lr=new Float64Array(m.memory.buffer,ptr,2)
  for(const [k,pin] of ['LSP','RSP'].entries()){
   assert(Math.abs(lr[k]-m.voltage(plan.outer.indexOf('V9'))+m.voltage(plan.outer.indexOf(pin)))<1e-10)
   sp[k].push(lr[k])
  }
 }
 const t=m.pulseMetric(0)
 assert(Math.abs(t-n/rate)<1e-11&&m.residual()<=1e-8)
 const timed={meanIC_A:m.pulseMetric(1)/t,rmsIC_A:Math.sqrt(m.pulseMetric(2)/t),peakIC_A:m.pulseMetric(3)}
 const errors=Object.fromEntries(Object.entries(timed).map(([k,v])=>[k,100*(v/ng.Q91[k]-1)]))
 const stereo=sp.map((a,i)=>{
  const mu=a.reduce((x,y)=>x+y)/n
  return 100*(Math.sqrt(a.reduce((s,x)=>s+(x-mu)**2,0)/n)/ng[i?'right':'left'].rmsAC_V-1)
 })
 const row={factor,steps:m.acceptedSteps()-first,edges:m.edges(),timed,errors,stereo,framePeak:peak,frameRMS:Math.sqrt(sum/n)}
 rows.push(row)
 console.log(factor,row.steps,errors,stereo,peak)
}
const [base,,fine,finest]=rows
assert(Math.abs(fine.errors.rmsIC_A)<1.5&&Math.abs(fine.errors.peakIC_A)<1)
assert(fine.steps<base.steps*1.05&&fine.steps>base.steps)
assert(Math.abs(finest.errors.rmsIC_A)<Math.abs(fine.errors.rmsIC_A))
assert(rows.every(r=>r.stereo.every(e=>Math.abs(e)<2)))
fs.writeFileSync(__dirname+'/pulse-step.json',JSON.stringify(rows,null,2))
