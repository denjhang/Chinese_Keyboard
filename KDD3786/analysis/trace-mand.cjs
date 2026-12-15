const fs=require('node:fs'),assert=require('node:assert/strict')
const {circuitPlan,makeBoard}=require('../realtime/compile')
const data=require('../KDD3786.json'),solver=require('../transient')
const mod=new WebAssembly.Module(fs.readFileSync(__dirname+'/../realtime/mna.wasm'))
const raw=fs.readFileSync(__dirname+'/../spice/trace_B.dat','utf8').trim().split(/\r?\n/)
const labels=raw.shift().trim().toUpperCase().split(/\s+/).map(n=>n.slice(2,-1))
const sp=raw.map(s=>s.trim().split(/\s+/).map(Number))
assert.equal(sp.length,17501)
const names='V9 V8 VIB VCLK FB VIBAC MB ME F4 PLUCK MP MG MO MW MA LINPUT LIN LOUT V9,LSP V9,RSP'.split(' ')
const rate=192000
const opts={rate,tone:0,style:5,mode:1,W1:0,W2:0,W3:45,W4:85,W5:50}
data.parts.C91.params.F=data.parts.C91.variants[1].F
function run(test){
 const plan=circuitPlan(data,opts,solver)
 for(const e of plan.components){
  if(e[1]!==2)continue
  if(test.includes('alpha')&&e[8])e[5]/=e[8]
  if(test.includes('vt'))e[6]*=.025865/.02585
  if(test.includes('bv')&&e[9]>50)e[5]=1e-18
 }
 const m=makeBoard(mod,plan)
 const ids=names.map(n=>plan.outer.indexOf(n))
 assert(ids.slice(0,-2).every(i=>i>=0))
 const rows=[]
 for(let i=0;i<35*rate/1000;i++){
  if(i===rate/1000)m.press(21)
  const addr=m.render(1)
  assert(addr)
  const volts=new Float64Array(m.memory.buffer,addr,2)
  rows.push(ids.map((id,j)=>id>=0?m.voltage(id):volts[j-names.length+2]))
 }
 const stats={}
 names.forEach((name,j)=>{
  const col=labels.indexOf(name)
  assert(col>0,name)
  const metrics=x=>{
   const mean=x.reduce((a,b)=>a+b)/x.length
   const rms=Math.sqrt(x.reduce((a,b)=>a+b*b,0)/x.length)
   return {mean,rms,ac:Math.sqrt(Math.max(0,rms*rms-mean*mean))}
  }
  const ref=metrics(sp.slice(500,-1).map(r=>r[col]))
  const wasm=metrics(rows.slice(rate/1000).map(r=>r[j]))
  const db=20*Math.log10(wasm.rms/ref.rms)
  stats[name]={ref,wasm,db}
  if(test==='base')console.log(name,...[ref.mean,wasm.mean,ref.ac,wasm.ac,db].map(x=>x.toFixed(3)))
 })
 console.log(test,m.edges(),stats['V9,LSP'].db,stats['V9,RSP'].db)
 return stats
}
const modes=['base','alpha','vt','bv','alpha vt bv']
const results=Object.fromEntries(modes.map(t=>[t,run(t)]))
assert(Math.abs(results.base.ME.ref.mean-results.base.ME.wasm.mean)<.001,'C91 initial charge')
fs.writeFileSync(__dirname+'/trace-mand.json',JSON.stringify(results,null,2))
