const fs=require('node:fs'),assert=require('node:assert/strict')
const {circuitPlan,makeBoard}=require('../realtime/compile'),solve=require('../transient')
const d=require('../KDD3786.json'),{opt,C91_F}=require('./organ-mix.json').mix_photo
d.parts.C91.params.F=C91_F
const mod=new WebAssembly.Module(fs.readFileSync(__dirname+'/../realtime/mna.wasm'))
const rows=require('./live-accuracy.json').rows
for(const rate of [9600,12000,24000,48000]){
 const runs=rows.filter(r=>r.rate===rate).map(r=>{
  const plan=circuitPlan(d,{...opt,rate,pulseRefine:r.pulseRefine,localNewton:r.localNewton},solve)
  const m=makeBoard(mod,plan)
  m.reducePitch(1)
  const initial=m.iterations(0)
  return {m,r,initial,times:[],cpu:0}
 })
 for(let b=0;b<20;b++)for(let i=0;i<4;i++){
  const run=runs[(b+i)%4],m=run.m
  const cpu=process.cpuUsage(),start=performance.now()
  const first=b?0:Math.round(rate/1000)
  if(!b){assert(m.render(first));m.press(21)}
  assert(m.render(rate/40-first))
  run.times.push(performance.now()-start)
  const elapsed=process.cpuUsage(cpu)
  run.cpu+=elapsed.user+elapsed.system
 }
 for(const {m,r,times,cpu,initial} of runs){
  assert.equal(m.edges(),r.edges)
  assert.equal(m.iterations(0)-initial,r.iters)
  assert.equal(m.acceptedSteps(),r.steps)
  const wallMs=times.reduce((a,b)=>a+b)
  r.blocks={wallMs,cpuMs:cpu/1000,late:times.filter(t=>t>25).length,times}
  console.log(rate,+r.localNewton,+r.pulseRefine,Math.round(wallMs),cpu/1000,r.blocks.late)
 }
}
const report={rows}
fs.writeFileSync(__dirname+'/live-cost.json',JSON.stringify(report,null,2))
fs.writeFileSync(__dirname+'/live-cost.js','const liveCost='+JSON.stringify(rows.map(r=>[r.rate,+r.localNewton,+r.pulseRefine,r.iters,r.peak,...r.err,r.blocks.wallMs,r.blocks.late]))+';')
