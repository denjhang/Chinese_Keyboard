const fs=require('node:fs'),assert=require('node:assert/strict')
const {circuitPlan,makeBoard}=require('../realtime/compile')
const data=require('../KDD3786.json'),solve=require('../transient')
const mod=new WebAssembly.Module(fs.readFileSync(__dirname+'/../realtime/mna.wasm'))
const opt={rate:48000,tone:0,mode:1,style:5,W1:85,W2:85,W3:45,W4:0,W5:50}
function run(tag,feedback2A,ratio){
 const d=structuredClone(data)
 for(let k=1;k<=37;k++)d.parts['RK'+k].params.ohm*=ratio
 const p=circuitPlan(d,{...opt,feedback2A},solve)
 const m=makeBoard(mod,p)
 const fields=['DIV','F4','MELODY','V9','LSP','RSP','CLK1','F1']
 const ids=fields.slice(0,6).map(n=>p.outer.indexOf(n))
 const rows=new Float32Array(48000*fields.length)
 const edges=[]
 for(let i=0;i<48000;i++){
  if(i===48)m.press(21)
  if(i===43200)m.press(0)
  assert(m.render(1))
  const trace=new Float64Array(m.memory.buffer,m.probes(),2)
  ids.forEach((id,j)=>rows[i*8+j]=m.voltage(id))
  rows.set(trace,8*i+6)
  if((i+1)%4800===0)edges.push(m.edges())
 }
 assert(rows.every(Number.isFinite))
 fs.writeFileSync(__dirname+'/feedback-'+tag+'.bin',Buffer.from(rows.buffer))
 console.log(tag,edges)
 return {tag,feedback2A,ratio,fields,edges,peak:m.residual()}
}
const results=[run('baseline',false,1),run('physical',true,1),run('sensitivity',true,.5)]
fs.writeFileSync(__dirname+'/feedback-run.json',JSON.stringify({opt,results},null,2))
