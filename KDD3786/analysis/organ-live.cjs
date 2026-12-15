// Recompute raw differential speaker voltages for the filmed contact sequence.
const fs=require('node:fs'),assert=require('node:assert/strict')
const {circuitPlan,makeBoard}=require('../realtime/compile')
const board=require('../KDD3786.json'),solver=require('../transient')
const mod=new WebAssembly.Module(fs.readFileSync(__dirname+'/../realtime/mna.wasm'))
const {duration_ms,events}=require('./contact-audit.json')
const {opt,C91_F}=require('./organ-mix.json').mix_photo
board.parts.C91.params.F=C91_F
const results={}
for(const [name,rate,fast] of [['live',9600,true],['full',9600,false],['fine',48000,false]]){
 const plan=circuitPlan(board,{...opt,rate},solver),m=makeBoard(mod,plan)
 const samples=new Float32Array(duration_ms*rate/500)
 const ids=['V9','LSP','RSP'].map(n=>plan.outer.indexOf(n))
 assert(ids.every(i=>i>=0))
 m.reducePitch(+fast)
 let blocks=0,reduced=0,held=0
 const start=performance.now()
 for(let i=0;i<events.length;i++){
  const [ms,key]=events[i],end=events[i+1]?.[0]??duration_ms
  m.press(key)
  for(let t=ms;t<end;t+=25){
   const n=rate/40,addr=m.render(n)
   assert(addr)
   const out=new Float64Array(m.memory.buffer,addr,2*n)
   const [v,l,r]=ids.map(id=>m.voltage(id))
   assert.equal(out.at(-2),v-l);assert.equal(out.at(-1),v-r)
   samples.set(out,t*rate/500)
   blocks++
   if(key){held++;reduced+=m.pitchReduced()}
  }
 }
 assert(samples.every(Number.isFinite))
 results[name]={rate,fast,blocks,held,reduced,edges:m.edges(),elapsed_ms:performance.now()-start}
 console.log(name,results[name])
 fs.writeFileSync(__dirname+'/organ-'+name+'.f32',Buffer.from(samples.buffer))
}
fs.writeFileSync(__dirname+'/organ-live-run.json',JSON.stringify({opt,C91_F,results},null,2))
