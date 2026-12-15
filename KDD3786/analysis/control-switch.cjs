const assert=require('node:assert/strict'),fs=require('node:fs')
const {makeBoard,circuitPlan,controlChanges}=require('../realtime/compile')
const data=require('../KDD3786.json'),solve=require('../transient')
const mod=new WebAssembly.Module(fs.readFileSync(__dirname+'/../realtime/mna.wasm'))
const read=ext=>fs.readFileSync(__dirname+'/../spice/control-switch.'+ext,'utf8')
const cfg=JSON.parse(read('json')),{nodes,ms,actions}=cfg
assert(/ngspice-41 done/.test(read('log'))&&!/aborted|timestep too small|^Error:/im.test(read('log')))
const lines=read('dat').trim().split(/\r?\n/)
assert.deepEqual(lines.shift().trim().toLowerCase().split(/\s+/),['time',...nodes.map(n=>'v('+n.toLowerCase()+')')])
assert.equal(lines.length,ms*200+1)
function measure(rate,rows){
 const idx=n=>nodes.indexOf(n)
 const series=n=>rows.map(r=>r[idx(n)])
 const rise=n=>series(n).flatMap((v,i)=>i&&v>rows[i][0]/2&&rows[i-1][idx(n)]<=rows[i-1][0]/2?[i*1000/rate]:[])
 const times=[1,...actions.map(a=>a[0]),ms]
 const windows=times.slice(1).map((end,i)=>{
  const start=times[i],slice=rows.slice(start*rate/1000+1,end*rate/1000+1)
  const levels=['LSP','RSP'].map(n=>{
   const a=slice.map(r=>r[0]-r[idx(n)])
   const mean=a.reduce((s,x)=>s+x,0)/a.length
   const rms=Math.sqrt(a.reduce((s,x)=>s+(x-mean)**2,0)/a.length)
   assert(Number.isFinite(rms)&&rms>0)
   return {mean,rms,peak:Math.max(...a.map(v=>Math.abs(v-mean)))}
  })
  return {start,end,levels}
 })
 return {windows,edges:rise('CLK1').length,clk:rise('CLK3'),trig:rise('TRIG'),down:rise('S0'),
  states:[120,135,190,245,320].map(t=>[0,1,2,3].find(k=>rows[t*rate/1000][idx('S'+k)]>4.5)??-1)}
}
const ng=measure(200000,lines.map((line,i)=>{
 const [t,...row]=line.trim().split(/\s+/).map(Number)
 assert(Math.abs(t-i/200000)<1e-9&&row.length===nodes.length&&row.every(Number.isFinite))
 return row
}))
function wasm(rate){
 const [W1,W2,W3,W4,W5]=cfg.knobs
 const opts={...cfg,rate,W1,W2,W3,W4,W5}
 let plan=circuitPlan(data,opts,solve)
 const m=makeBoard(mod,plan),ids=nodes.map(n=>plan.outer.indexOf(n))
 const sample=()=>ids.map((id,j)=>nodes[j]==='CLK1'?new Float64Array(m.memory.buffer,m.probes(),1)[0]:m.voltage(id))
 const rows=[sample()]
 let action=0
 for(let i=0;i<ms*rate/1000;i++){
  if(i===rate/1000)m.press(cfg.key)
  if(action<actions.length&&i===actions[action][0]*rate/1000){
   const [,id,val]=actions[action++]
   opts[id]=val
   const next=circuitPlan(data,opts,solve)
   for(const row of controlChanges(plan,next))assert(m.controlG(...row))
   plan=next
  }
  const ptr=m.render(1)
  assert(ptr,JSON.stringify({rate,i,ms:i*1000/rate,action,state:rows.at(-1)}))
  const r=sample(),out=new Float64Array(m.memory.buffer,ptr,2)
  assert.equal(out[0],r[0]-r.at(-2));assert.equal(out[1],r[0]-r.at(-1))
  rows.push(r)
 }
 assert.equal(action,actions.length)
 assert(m.residual()<=1e-8)
 const result=measure(rate,rows)
 result.edges=m.edges()
 const error=result.windows.map(({levels},i)=>levels.map(({rms},k)=>100*(rms/ng.windows[i].levels[k].rms-1)))
 return {...result,rate,error,peakResidual:m.residual()}
}
const runs=[48000,192000].map(wasm)
assert.deepEqual(ng.states,[2,0,1,0,1])
assert.equal(ng.trig.length,5)
assert.equal(ng.clk.length,6)
assert.equal(ng.down.length,2)
for(const r of runs){
 assert.deepEqual(r.states,ng.states)
 for(const id of ['trig','clk','down']){
  assert.equal(r[id].length,ng[id].length)
  assert(r[id].every((t,i)=>Math.abs(t-ng[id][i])<1))
 }
 assert(r.down[0]<=130+1000/r.rate+1e-8)
 assert(r.error.flat().every(v=>Math.abs(v)<6))
}
for(const r of [ng,...runs])console.log(r.rate,r.edges,r.clk,r.trig,r.down,r.states,r.error?.map(a=>a.map(v=>+v.toFixed(2))))
fs.writeFileSync(__dirname+'/control-switch.json',JSON.stringify({ng,runs},null,2))
fs.writeFileSync(__dirname+'/switch-data.js','const switchStudy='+JSON.stringify({ng,runs,actions})+';')
