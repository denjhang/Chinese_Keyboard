const fs=require('node:fs'),assert=require('node:assert/strict')
const {circuitPlan,makeBoard}=require('../realtime/compile'),solve=require('../transient')
const data=require('../KDD3786.json'),{opt,C91_F}=require('./organ-mix.json').mix_photo
const mod=new WebAssembly.Module(fs.readFileSync(__dirname+'/../realtime/mna.wasm'))
data.parts.C91.params.F=C91_F
const low=process.argv.includes('--live')
const worker=process.argv.includes('--worker')
const results=[]
const live=[9600,12000,24000].flatMap(rate=>[0,768000].map(target=>[rate,target]))
for(const [rate,target] of worker?[...live,[48000,0],[48000,768000]]:low?live:[[48000,0],[48000,768000],[48000,3072000],[96000,768000],[192000,768000]]){
 const start=performance.now()
 const plan=circuitPlan(data,{...opt,rate,pulseRefine:!!target},solve)
 if(target)plan.pulse[3]=1/target
 const m=makeBoard(mod,plan)
 if(worker){
  m.reducePitch(1)
  m.press(21)
  const times=[],cpu=process.cpuUsage()
  for(let i=0;i<20;i++){
   const tick=performance.now()
   assert(m.render(rate/40))
   times.push(performance.now()-tick)
  }
  const elapsed=process.cpuUsage(cpu)
  assert(m.residual()<=1e-8&&m.edges()>1200)
  const stats={rate,target,steps:m.acceptedSteps(),edges:m.edges(),reduced:m.pitchReduced(),residual:m.residual(),
   cpuMs:(elapsed.user+elapsed.system)/1000,wallMs:times.reduce((a,b)=>a+b),late:times.filter(t=>t>25).length,blocksMs:times}
  results.push(stats)
  console.log(rate,target,stats.reduced,stats.cpuMs,stats.wallMs,stats.late)
  continue
 }
 const ids=['VIB','ME','MG'].map(n=>plan.outer.indexOf(n))
 assert(ids.every(i=>i>=0))
 const out=new Float64Array(rate/2*ids.length)
 for(let i=0;i<rate/2;i++){
  if(i===Math.round(rate/1000))m.press(21)
  assert(m.render(1))
  ids.forEach((id,k)=>out[i*3+k]=m.voltage(id))
 }
 assert(m.residual()<=1e-8&&out.every(Number.isFinite))
 const stats={rate,target,press_ms:1000*Math.round(rate/1000)/rate,steps:m.acceptedSteps(),ms:performance.now()-start,edges:m.edges(),residual:m.residual()}
 results.push(stats)
 fs.writeFileSync(__dirname+'/gate-charge-'+rate+'-'+target+'.bin',Buffer.from(out.buffer))
 console.log(rate,m.edges(),m.residual())
}

fs.writeFileSync(__dirname+(worker?'/gate-cost-worker.json':low?'/gate-cost-live.json':'/gate-cost.json'),JSON.stringify(results,null,2))
