const fs=require('node:fs'),assert=require('node:assert/strict')
const {circuitPlan,makeBoard}=require('../realtime/compile'),solve=require('../transient')
const board=require('../KDD3786.json'),{opt,C91_F}=require('./organ-mix.json').mix_photo
board.parts.C91.params.F=C91_F
const mod=new WebAssembly.Module(fs.readFileSync(__dirname+'/../realtime/mna.wasm'))
function metrics(rate,samples){
 const edges=[],summed=[0,0],squares=[0,0]
 let length=0
 samples.forEach(([v,me,l,r],i)=>{
  if(i&&v>=4.5&&samples[i-1][0]<4.5)edges.push(i)
  if(i<.1*rate||i>=.4*rate)return
  length++
  for(const [j,x] of [l,r].entries()){summed[j]+=x;squares[j]+=x*x}
 })
 assert.equal(edges.length,8)
 return {rms:squares.map((s,j)=>Math.sqrt(s/length-(summed[j]/length)**2)),ME:edges.slice(0,7).map(i=>samples[i+Math.round(.002*rate)][1])}
}
const raw=fs.readFileSync(__dirname+'/../spice/gate-reference.dat','utf8').trim().split(/\r?\n/).slice(1)
const ng=metrics(100000,raw.map(line=>{const v=line.trim().split(/\s+/).map(Number);return [v[1],v[2],v[7]-v[8],v[7]-v[9]]}))
const rows=[]
for(const rate of [9600,12000,24000,48000])for(const localNewton of [false,true])for(const pulseRefine of [false,true]){
 const p=circuitPlan(board,{...opt,rate,localNewton,pulseRefine},solve),m=makeBoard(mod,p)
 const ids=['VIB','ME'].map(n=>p.outer.indexOf(n))
 assert(ids.every(n=>n>=0))
 m.reducePitch(1)
 const prev=m.iterations(0),samples=[]
 for(let i=0;i<rate/2;i++){
  if(i===Math.round(rate/1000))m.press(21)
  const ptr=m.render(1)
  assert(ptr)
  samples.push([m.voltage(ids[0]),m.voltage(ids[1]),...new Float64Array(m.memory.buffer,ptr,2)])
 }
 const obs=metrics(rate,samples),err=obs.rms.map((x,i)=>100*(x/ng.rms[i]-1))
 const peak=Math.max(...obs.ME.map((x,i)=>Math.abs(x-ng.ME[i])))
 const row={rate,localNewton,pulseRefine,obs,err,peak,iters:m.iterations(0)-prev,steps:m.acceptedSteps(),edges:m.edges(),residual:m.residual()}
 assert(row.residual<=1e-8&&row.edges>1200)
 rows.push(row)
 console.log(rate,+localNewton,+pulseRefine,row.iters,peak.toFixed(3),err.map(x=>x.toFixed(2)))
}
fs.writeFileSync(__dirname+'/live-accuracy.json',JSON.stringify({ng,rows},null,2))
