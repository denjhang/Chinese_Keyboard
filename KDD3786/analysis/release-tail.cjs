// Independent free-running clocks. Do not reset, phase-lock or force the divider.
const fs=require('node:fs'),assert=require('node:assert/strict')
const {makeBoard,circuitPlan}=require('../realtime/compile'),data=require('../KDD3786.json'),solver=require('../transient')
const mod=new WebAssembly.Module(fs.readFileSync(__dirname+'/../realtime/mna.wasm'))
const cfg=require('../spice/release-tail.json'),{nodes,events,ms}=cfg
const [W1,W2,W3,W4,W5]=cfg.knobs
const path=__dirname+'/release-runs.json'
function measure(rows,rate,release,edges){
 const idx=n=>nodes.indexOf(n)
 const state=r=>['F8','F4','F2','F1'].reduce((a,n,i)=>a+((r[idx(n)]>r[1]/2)<<i),0)
 const windows=[[0,3],[3,8],[8,13],[13,20],[3,20],[20,35],[35,50]]
 const result={release,edges,state:state(rows[rate/1000]),end:state(rows.at(-1)),windows:[]}
 for(const [a,b] of windows){
  const part=rows.slice(a*rate/1000,b*rate/1000)
  assert.equal(part.length,(b-a)*rate/1000)
  const values={}
  for(const n of ['ME','MO','LINPUT','RINPUT','LSP','RSP']){
   const v=part.map(r=>n.endsWith('SP')?r[1]-r[idx(n)]:r[idx(n)])
   const mean=v.reduce((x,y)=>x+y)/v.length
   const rms=Math.sqrt(v.reduce((s,x)=>s+(x-mean)**2,0)/v.length)
   assert(Number.isFinite(rms))
   values[n]={mean,rms}
  }
  result.windows.push({a,b,values})
 }
 return result
}
function run(rate,substeps,offsets){
 const plan=circuitPlan(data,{...cfg,rate,substeps,W1,W2,W3,W4,W5},solver)
 const m=makeBoard(mod,plan),ids=nodes.map(n=>plan.outer.indexOf(n))
 assert(ids.slice(1).every(i=>i>=0))
 let pos=0
 function advance(end){
  while(pos<end){const count=Math.min(end-pos,4096);assert(m.render(count));pos+=count}
 }
 for(const [time,keys] of events.slice(0,-1)){
  advance(time*rate/1000)
  m.press(keys.length===1?keys[0]:{keys})
 }
 const mem=new Uint8Array(m.memory.buffer)
 return offsets.map(offset=>{
  const release=events.at(-1)[0]+offset
  advance(Math.round(release*rate/1000))
  const snapshot=mem.slice(),rows=[]
  m.press(0)
  for(let i=0;i<=rate*.05;i++){
   rows.push(ids.map((id,k)=>k?m.voltage(id):0))
   if(i<rate*.05)assert(m.render(1))
  }
  const r={rate,substeps,...measure(rows,rate,release,m.edges()),residual:m.residual()}
  assert.equal(r.state,r.edges%16)
  assert.equal(r.state,r.end)
  assert(r.residual<=1e-8)
  mem.set(snapshot)
  return r
 })
}
if(!process.argv.includes('--compare')){
 const runs=[]
 for(const [rate,steps] of [[48000,16],[48000,32],[48000,64],[48000,128],[192000,4],[192000,8],[192000,16],[192000,32]]){
  const offsets=rate===48000&&steps===16?Array.from({length:33},(_,i)=>(i-16)*.375):[0]
  runs.push(...run(rate,steps,offsets))
  const r=runs.find(x=>x.rate===rate&&x.substeps===steps&&x.release===201)
  console.log(rate,steps,r.edges,r.state,r.windows[4].values.LSP.rms)
 }
 fs.writeFileSync(path,JSON.stringify(runs,null,2))
}
if(process.argv.includes('--compare')){
 const read=ext=>fs.readFileSync(__dirname+'/../spice/release-tail.'+ext,'utf8')
 assert(/ngspice-41 done/.test(read('log'))&&!/timestep too small|aborted|^Error:/im.test(read('log')))
 const lines=read('dat').trim().split(/\r?\n/)
 assert.deepEqual(lines.shift().trim().toLowerCase().split(/\s+/),['time',...nodes.map(n=>'v('+n.toLowerCase()+')')])
 assert.equal(lines.length,ms*500+1)
 let high=false,edges=0
 const rows=[]
 lines.forEach((line,i)=>{
  const [time,...v]=line.trim().split(/\s+/).map(Number)
  assert(Math.abs(time-i/500000)<1e-9&&v.length===nodes.length&&v.every(Number.isFinite))
  const on=v[0]>v[1]/2
  if(i&&on&&!high)edges++
  high=on
  if(i>=201*500&&i<=251*500)rows.push(v)
 })
 const ng=measure(rows,500000,201,edges)
 assert.equal(ng.state,ng.end)
 const runs=JSON.parse(fs.readFileSync(path))
 const summary=r=>{
  const mv=n=>r.windows[4].values[n].rms*1000
  return [r.rate||500000,r.substeps||0,r.release,r.edges,r.state,...['ME','MO','LINPUT','RINPUT','LSP','RSP'].map(n=>+mv(n).toFixed(3))]
 }
 const table=[ng,...runs].map(summary)
 console.table(table.filter(r=>r[2]===201||r[4]===ng.state))
 const sweep=runs.filter(r=>r.rate===48000&&r.substeps===16)
 assert.equal(sweep.length,33)
 assert.equal(new Set(sweep.map(r=>r.state)).size,16)
 const stable=runs.filter(r=>r.release===201&&r.rate*r.substeps>=3072000)
 assert.equal(stable.length,4)
 assert(stable.every(r=>r.edges===ng.edges&&r.state===ng.state))
 const fine=stable.find(r=>r.rate===192000&&r.substeps===32)
 const {renderContacts,encodeStereo}=require('../realtime/render')
 const plan=circuitPlan(data,{...cfg,rate:fine.rate,substeps:fine.substeps,W1,W2,W3,W4,W5},solver)
 const actions=events.map(([t,k])=>[t*192,k.length>1?{keys:k}:k[0]||0])
 const take=renderContacts(mod,plan,actions,ms*192)
 assert.equal(take.edges,ng.edges)
 for(const [i,pin] of ['LSP','RSP'].entries()){
  // The WAV starts at t=dt. The state trace includes t=0.
  const v=take.samples.slice(204*384-2,221*384-2).filter((x,k)=>k%2===i)
  const mean=v.reduce((s,x)=>s+x)/v.length
  const rms=Math.sqrt(v.reduce((s,x)=>s+(x-mean)**2,0)/v.length)
  assert(Math.abs(rms/fine.windows[4].values[pin].rms-1)<1e-10)
 }
 const {output,scale}=encodeStereo(take.samples,fine.rate)
 fs.writeFileSync(__dirname+'/release-fine.wav',Buffer.from(output))
 fs.writeFileSync(__dirname+'/release-fine.json',JSON.stringify({rate:fine.rate,substeps:fine.substeps,scale,actions,edges:take.edges,peak:take.peak},null,2))
 fs.writeFileSync(__dirname+'/release-reference.json',JSON.stringify(ng,null,2))
 fs.writeFileSync(__dirname+'/release-data.js','const releaseTable='+JSON.stringify(table)+';')
}
