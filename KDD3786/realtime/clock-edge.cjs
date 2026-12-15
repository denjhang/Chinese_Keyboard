const fs=require('node:fs'),assert=require('node:assert/strict')
const {circuitPlan,makeBoard}=require('./compile'),solve=require('../transient'),data=require('../KDD3786.json')
const mod=new WebAssembly.Module(fs.readFileSync(__dirname+'/mna.wasm'))
function run(rate,reduced,mode,key=21,delay){
 const plan=circuitPlan(data,{rate,tone:0,mode:1,style:5,W1:85,W2:85,W3:45,W4:0,W5:50,edgeMode:mode>0},solve)
 if(delay!==undefined)plan.cpDelay=delay
 const m=makeBoard(mod,plan)
 if(mode<0)assert.equal(m.edgeMode(0,0),1)
 m.reducePitch(+reduced)
 const ids=['V9','F8','F4','F2','F1'].map(n=>plan.outer.indexOf(n))
 assert(ids.every(i=>i>=0))
 const output=[],edges=[],sq=[0,0],dt=1/rate
 let frames=0,multiple=0,applied=0,spill=0
 for(let k=0;k<rate*.04;k++){
  if(k===Math.round(rate*.001))m.press(key)
  const last=m.edges(),ptr=m.render(1)
  assert(ptr)
  const delta=m.edges()-last
  if(delta>1)multiple++
  if(mode>0)assert.equal(m.edgeCount(),delta)
  for(let j=0;j<delta;j++){
   const f=mode>0?m.edgeOffset(j)*rate:0
   assert(f>=0&&f<=1.0000001)
   edges.push((k+f)*dt)
  }
  if(mode>0){
   while(applied<edges.length&&edges[applied]+plan.cpDelay<=(k+1)*dt)applied++
   assert.equal(m.dividerState(),applied&15)
   if(applied<edges.length)spill++
  }
  const volts=Array.from(new Float64Array(m.memory.buffer,ptr,2))
  output.push([...volts,...ids.map(i=>m.voltage(i))])
  if(k>=rate*.005){frames++;volts.forEach((v,i)=>sq[i]+=v*v)}
 }
 if(delay>0)assert(spill>0)
 assert.equal(edges.length,m.edges())
 assert(m.residual()<=1e-8)
 return {rate,reduced,mode,key,steps:m.acceptedSteps(),multiple,edges,output,rms:sq.map(s=>Math.sqrt(s/frames)),residual:m.residual()}
}
const rows=[]
for(const [rate,reduced] of [[12000,true],[24000,true],[48000,false],[96000,false],[192000,false]]){
 const base=run(rate,reduced,0),fresh=run(rate,reduced,1)
 assert.deepEqual(base, {...run(rate,reduced,-1),mode:0})
 assert(fresh.edges.length>90)
 assert(fresh.edges.every((e,i)=>!i||e>fresh.edges[i-1]))
 console.log(rate,base.edges.length,fresh.edges.length,base.steps,fresh.steps)
 rows.push(base,fresh)
}
const high=run(4000,true,1,1)
console.log('4 kHz stress, key 1',high.multiple,high.edges.length)
assert(high.multiple>0)
for(const delay of [0,.75/4000])run(4000,true,1,1,delay)
fs.writeFileSync(__dirname+'/clock-edge-raw.json',JSON.stringify(rows))
