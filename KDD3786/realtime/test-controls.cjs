const fs=require('node:fs'),assert=require('node:assert/strict')
const {makeBoard,circuitPlan,controlChanges}=require('./compile')
const data=require('../KDD3786.json'),solver=require('../transient')
const mod=new WebAssembly.Module(fs.readFileSync(__dirname+'/mna.wasm'))
const runs=[]
for(const extra of [{},{feedback2A:true,candidate2A:true,supplyB:true,localNewton:true,speaker:'sealed',cuts:['PLUCK']}]){
 const build=values=>circuitPlan(data,{rate:9600,...extra,...values},solver)
 let plan=build({mode:0,style:0,tone:0})
 const m=makeBoard(mod,plan)
 m.reducePitch(1);m.press(21)
 const nc=plan.components.filter(x=>!x[0]&&x[1]===1).length
 function state(){
  return [m.edges(),m.acceptedSteps(),m.pitchReduced(),...plan.outer.map((_,i)=>m.voltage(i)),
   ...Array.from({length:2*nc},(_,i)=>m.capacitorProbe(0,i>>1,i%2))]
 }
 assert(m.render(480))
 assert(!m.controlG(0,0,0,1))
 const gains=plan.components.filter(e=>!e[0]&&!e[1]).map(e=>e[5])
 const trials=[]
 for(let i=0;i<72;i++){
  const style=i%6,tone=(Math.floor(i/6)+style)%6,mode=Math.floor(i/36)
  const values={style,tone,mode,W1:i%2?100:0,W2:i%3?70:10,W3:i%4?85:0,W4:i%5?100:0,W5:i%6?85:15}
  const next=build(values),changes=controlChanges(plan,next)
  const old=state()
  for(const row of changes){
   assert(!m.controlG(row[0],-1,row[2],row[3]))
   assert(m.controlG(...row))
   gains[row[0]-1]=row[3]
  }
  assert.deepEqual(gains,next.components.filter(e=>!e[0]&&!e[1]).map(e=>e[5]))
  assert.deepEqual(state(),old)
  const ptr=m.render(240)
  assert(ptr&&m.edges()>old[0])
  const audio=new Float64Array(m.memory.buffer,ptr,480)
  assert(audio.every(Number.isFinite))
  const v=n=>m.voltage(plan.outer.indexOf(n))
  assert.equal(audio[478],v('V9')-v('LSP'))
  assert.equal(audio[479],v('V9')-v('RSP'))
  trials.push({values,changed:changes.length,edges:m.edges()-old[0],peak:Math.max(...audio.map(Math.abs))})
  plan=next
 }
 assert(m.residual()<=1e-8)
 assert.equal(new Set(trials.map(({values:v})=>[v.style,v.tone,v.mode].join())).size,72)
 runs.push({extra,nc,residual:m.residual(),trials})
 console.log('PASS',nc,'capacitors, 72 settings,',m.edges(),'edges',m.residual())
}
fs.writeFileSync(__dirname+'/controls.json',JSON.stringify(runs,null,2))
