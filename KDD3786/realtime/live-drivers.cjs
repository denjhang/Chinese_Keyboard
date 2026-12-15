// Replay interleaved key tests through the actual live Worker, with no audio device.
const fs=require('node:fs'),assert=require('node:assert/strict')
const {circuitPlan,makeBoard}=require('./compile'),{radiatedPressure}=require('./render')
const data=require('../KDD3786.json'),solve=require('../transient')
const binary=fs.readFileSync(__dirname+'/mna.wasm')
const src=fs.readFileSync(__dirname+'/live.js','utf8').split('function livePanel')[0]
const opts={tone:0,mode:1,style:5,W1:85,W2:85,W3:45,W4:0,W5:50,rate:9600}
const modes=['resistor','free','sealed']
function worker(speaker){
 const plan=circuitPlan(data,{...opts,speaker},solve)
 let msg
 const init=new Function('postMessage','let onmessage;'+makeBoard.toString()+';'+radiatedPressure.toString()+';'+src+';startWorker();return onmessage')
 const ctx={onmessage:init(d=>{msg=d})}
 ctx.onmessage({data:{plan,binary}})
 assert(msg.ready,msg.error)
 const beat=['LG','LR'].map(n=>plan.outer.indexOf(n))
 let prev=0
 return (key,pressure=true,contacts=key===prev?[]:[[0,key]])=>{
  prev=key
  ctx.onmessage({data:{contacts,beat,pull:true,pressure}})
  assert(!msg.error,msg.error)
  assert.equal(msg.out.length,480)
  assert(msg.out.every(Number.isFinite))
  return msg
 }
}
function continuity(speaker){
 const plan=circuitPlan(data,{...opts,speaker},solve)
 const m=makeBoard(new WebAssembly.Module(binary),plan)
 const pull=worker(speaker)
 m.reducePitch(1);m.press(21)
 const ptr=m.render(1920)
 assert(ptr)
 const volts=new Float64Array(m.memory.buffer,ptr,3840)
 const speed=new Float64Array(m.memory.buffer,m.cones(),3840)
 const pressure=radiatedPressure(speed,plan)
 for(let b=0;b<8;b++){
  const monitor=b%3!==0
  const {out}=pull(21,monitor)
  for(let k=0;k<out.length;k++){
   const j=b*480+k
   assert.equal(out[k],Math.fround(monitor?pressure[j]/2:volts[j]/6))
  }
 }
}
continuity('free');continuity('sealed')
for(const mode of modes){
 const pull=worker(mode)
 const events=[[24,21],[124,10],[205,0]]
 const a=pull(0,false,events)
 const m=makeBoard(new WebAssembly.Module(binary),circuitPlan(data,{...opts,speaker:mode},solve))
 m.reducePitch(1)
 let j=0
 for(const [end,key] of [...events,[240,0]]){
  const n=end-j
  const v=new Float64Array(m.memory.buffer,m.render(n),n*2)
  for(let k=0;k<v.length;k++)assert.equal(a.out[j*2+k],Math.fround(v[k]/6))
  m.press(key);j=end
 }
}
const pulls=modes.map(worker),rows=[]
for(const p of pulls)p(0)
for(let key=1;key<=37;key++){
 for(let i=0;i<3;i++){
  const index=(i+key)%3,p=pulls[index],blocks=[]
  let energy=0,peak=0
  for(let j=0;j<8;j++){
   const a=p(key)
   blocks.push(a.ms)
   for(const s of a.out){energy+=s*s;peak=Math.max(peak,Math.abs(s))}
  }
  assert(energy>0)
  rows.push({key,speaker:modes[index],ms:blocks.reduce((s,t)=>s+t),blocks,peak,rms:Math.sqrt(energy/3840)})
  for(let j=0;j<3;j++)p(0)
 }
}
const summary={}
for(const mode of modes){
 const r=rows.filter(x=>x.speaker===mode)
 const blocks=r.flatMap(x=>x.blocks).sort((a,b)=>a-b)
 summary[mode]={meanMs:r.reduce((s,x)=>s+x.ms,0)/37,under200:r.filter(x=>x.ms<200).length,
   p95BlockMs:blocks[Math.ceil(.95*blocks.length)-1],late:blocks.filter(x=>x>25).length,peak:Math.max(...r.map(x=>x.peak))}
}
console.log(summary)
fs.writeFileSync(__dirname+'/live-drivers.json',JSON.stringify({opts,summary,rows},null,2))
