// Fork an entire WASM linear memory image at the same pre-release state.
const fs=require('node:fs'),assert=require('node:assert/strict')
const {makeBoard,circuitPlan}=require('./compile'),board=require('../KDD3786.json'),solver=require('../transient')
const legacy=process.argv.includes('--legacy')
const mod=new WebAssembly.Module(fs.readFileSync(__dirname+(legacy?'/pre-clock-port.wasm':'/mna.wasm')))
const current=process.argv.includes('--current')
assert(!(current&&legacy))
const {opt,groups,frames}=require(current?'./key-matrix.json':'./pre-clock-matrix.json')
const rows=[]
for(const {style,mode,tone,keys} of groups){
 if(!keys.at(-1).edges)continue
 const plan=circuitPlan(board,{...opt,style,mode,tone},solver)
 const m=makeBoard(mod,plan),mem=new Uint8Array(m.memory.buffer)
 m.reducePitch(1)
 for(let k=1;k<=37;k++){
  m.press(k)
  assert(m.render(frames*2-(k===37?20:0)))
 }
 const trace=()=>new Float64Array(m.memory.buffer,m.probes(),2)[0]
 const cap=plan.components.filter(e=>e[0]&&e[1]===1).findIndex(e=>e[2]===2&&e[3]===3)
 assert(cap>=0)
 for(let offset=-19;offset<=20;offset++){
  assert(m.render(1))
  const clk=trace(),rail=m.voltage(plan.outer.indexOf('V9')),reduced=m.pitchReduced()
  const snapshot=mem.slice(),edges=m.edges()
  const fork=fine=>{
   mem.set(snapshot)
   m.press(0)
   if(fine)m.reducePitch(0)
   const c13=m.capacitorProbe(1,cap,0)
   const steps=m.oscillatorSteps()
   assert(m.render(1))
   const first=m.edges()-edges,end=trace(),after=m.capacitorProbe(1,cap,0)
   assert(m.render(19))
   return {first,total:m.edges()-edges,end,c13,after,steps:m.oscillatorSteps()-steps}
  }
  const coarse=fork(false),fine=fork(true)
  assert.equal(coarse.c13,fine.c13)
  mem.set(snapshot)
  const row={style,mode,tone,offset,clk,rail,reduced,coarse,fine}
  if(!legacy){
   assert.equal(coarse.total,fine.total)
   assert.equal(coarse.first,Number(clk<rail*.5&&coarse.end>rail*.5))
  }
  rows.push(row)
 }
}
console.log(rows.length,...['coarse','fine'].map(k=>rows.filter(r=>r[k].total).length))
assert.equal(rows.length,120)
fs.writeFileSync(__dirname+(legacy?'/pre-clock-port.json':current?'/release-current.json':'/release-phase.json'),JSON.stringify(rows,null,2))
