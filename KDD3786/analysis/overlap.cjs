const fs=require('node:fs'),assert=require('node:assert/strict')
const {makeBoard,circuitPlan}=require('../realtime/compile'),solver=require('../transient'),data=require('../KDD3786.json')
const {renderContacts,encodeStereo}=require('../realtime/render')
const mod=new WebAssembly.Module(fs.readFileSync(__dirname+'/../realtime/mna.wasm'))
const cfg=require('../spice/overlap.json'),{events,ms}=cfg
const read=ext=>fs.readFileSync(__dirname+'/../spice/overlap.'+ext,'utf8')
assert(/ngspice-41 done/.test(read('log'))&&!/aborted|timestep too small|^Error:/im.test(read('log')))
const lines=read('dat').trim().split(/\r?\n/)
assert.deepEqual(lines.shift().trim().toLowerCase().split(/\s+/),['time',...cfg.nodes.map(n=>'v('+n.toLowerCase()+')')])
assert.equal(lines.length,ms*500+1)
const ref=lines.map((line,i)=>{
 const [t,clk,v9,key,k9,k21,k32,l,r]=line.trim().split(/\s+/).map(Number)
 assert(Math.abs(t-i/5e5)<1e-10)
 return [clk-v9*.5,v9-l,v9-r,k9,k21,k32]
})
function stats(rows,rate){
 return events.map(([t,keys],i)=>{
  const a=(t+3)*rate/1000,b=(events[i+1]?.[0]??ms)*rate/1000
  const edges=[]
  for(let j=a;j<b;j++)if(rate===500000?rows[j-1][0]<=0&&rows[j][0]>0:rows[j][0]>rows[j-1][0])edges.push(j)
  const hz=edges.length>1?(edges.length-1)*rate/(edges.at(-1)-edges[0]):0
  assert(keys.length?hz>0:!edges.length)
  const rms=[1,2].map(n=>{
   const v=rows.slice(a,b).map(x=>x[n]),avg=v.reduce((s,x)=>s+x)/v.length
   return Math.sqrt(v.reduce((s,x)=>s+(x-avg)**2,0)/v.length)
  })
  return {keys,hz,rms}
 })
}
const ng=stats(ref,500000),runs=[]
for(const rate of [48000,192000]){
 const [W1,W2,W3,W4,W5]=cfg.knobs
 const plan=circuitPlan(data,{...cfg,W1,W2,W3,W4,W5,rate},solver)
 const m=makeBoard(mod,plan)
 for(let i=1;i<=37;i++)assert.equal(m.conductance([i]),plan.taps[i])
 const actions=events.map(([t,keys])=>[t*rate/1000,keys.length>1?{keys}:keys[0]||0])
 const timeline=new Map(actions),rows=[[0,0,0]],frames=ms*rate/1000
 for(let i=0;i<frames;i++){
  if(timeline.has(i))m.press(timeline.get(i))
  const ptr=m.render(1);assert(ptr)
  rows.push([m.edges(),...new Float64Array(m.memory.buffer,ptr,2)])
 }
 assert(m.residual()<=1e-8)
 const result=stats(rows,rate).map((x,i)=>({...x,ohm:x.keys.length?1/m.conductance(x.keys):1/plan.taps[0],
  cents:x.hz?1200*Math.log2(x.hz/ng[i].hz):null,rmsError_pct:x.rms.map((v,k)=>100*(v/ng[i].rms[k]-1))}))
 console.log(rate,result.map(x=>[x.keys.join('+'),x.hz.toFixed(1),x.cents?.toFixed(2),...x.rmsError_pct.map(v=>v.toFixed(2))]))
 const {samples}=renderContacts(mod,plan,actions,frames)
 assert(samples.every((v,j)=>v===rows[1+(j>>1)][1+j%2]))
 for(const r of result.filter(x=>x.keys.length)){
  assert(Math.abs(r.cents)<8)
  assert(r.rmsError_pct.every(v=>Math.abs(v)<4))
 }
 const {output,scale}=encodeStereo(samples,rate)
 if(rate===48000)fs.writeFileSync(__dirname+'/overlap.wav',Buffer.from(output))
 runs.push({rate,result,scale})
}
fs.writeFileSync(__dirname+'/overlap.json',JSON.stringify({ng,runs},null,2))
