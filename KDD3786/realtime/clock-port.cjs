// Use a fresh DC solution for each key and solver. No switch events during hold.
const fs=require('node:fs'),assert=require('node:assert/strict')
const {makeBoard,circuitPlan}=require('./compile'),board=require('../KDD3786.json'),solver=require('../transient')
const mods=['pre-clock-port','mna'].map(name=>new WebAssembly.Module(fs.readFileSync(__dirname+'/'+name+'.wasm')))
const {opt}=require('./pre-clock-matrix.json')
const plan=circuitPlan(board,{...opt,tone:0,mode:1,style:5},solver)
function test(key,version){
 const m=makeBoard(mods[version?1:0],plan)
 const rail=plan.outer.indexOf('V9'),threshold=board.parts.IC1.params.threshold
 const reduced=version!==2
 if(reduced)m.reducePitch(1)
 m.press(key)
 assert(m.render(240))
 const mem=new Uint8Array(m.memory.buffer)
 const snapshot=new Uint8Array(mem.length)
 const clk=()=>new Float64Array(m.memory.buffer,m.probes(),1)[0]
 const before=m.edges()
 let low=0,high=0,lowSum=0,highSum=0,events=0,hidden=0,rest=0,fallback=0
 for(let i=0;i<480;i++){
  assert(m.render(1))
  const v=clk(),hi=m.voltage(rail)*threshold
  if(v>hi){high++;highSum+=v}else{low++;lowSum+=v}
  if(reduced&&!m.pitchReduced())fallback++
  // The next sample of each independent branch is a released key.
  snapshot.set(mem)
  const n=m.edges()
  m.press(0)
  assert(m.render(1))
  const pulses=m.edges()-n
  events+=pulses
  if(pulses&&v>hi)hidden++
  if(clk()<=hi)rest++
  mem.set(snapshot)
 }
 return {low,high,lowMean:low?lowSum/low:null,highMean:high?highSum/high:null,
         edges:m.edges()-before,events,hidden,rest,fallback}
}
const report=[]
for(const key of [1,10,21,29,37]){
 const [previous,current,full]=[0,1,2].map(i=>test(key,i))
 console.log(key,previous,current,full)
 assert.equal(current.edges,previous.edges)
 assert.equal(current.hidden,0)
 assert.equal(current.events,current.low)
 assert(current.low>0&&current.high>0)
 assert(Math.abs(current.lowMean-full.lowMean)<.2)
 assert(Math.abs(current.highMean-full.highMean)<.02)
 report.push({key,previous,current,full})
}
fs.writeFileSync(__dirname+'/clock-port.json',JSON.stringify(report,null,2))
fs.writeFileSync(__dirname+'/clock-port-data.js','const clockPortRuns='+JSON.stringify(report)+';')
