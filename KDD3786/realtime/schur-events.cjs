const fs=require('node:fs'),assert=require('node:assert/strict')
const {circuitPlan,makeBoard}=require('./compile'),data=require('../KDD3786.json'),solve=require('../transient')
const mod=new WebAssembly.Module(fs.readFileSync(__dirname+'/schur.wasm'))
const report=[]
for(const [j,{opt,max}] of require('./schur.json').entries()){
 const d=structuredClone(data)
 d.parts.C91.params.F=5e-7
 if(j===2)d.parts.R22.params.ohm*=2
 const p=circuitPlan(d,opt,solve)
 const pair=[makeBoard(mod,p),makeBoard(mod,p)]
 assert(pair[1].schurMode(1))
 pair.forEach(m=>m.reducePitch(+(opt.rate===9600)))
 const keys=[21,21,21,37,{keys:[9,21]},1,0,0]
 const first={},series=[]
 for(let i=0;i<opt.rate/5;i++){
  const block=Math.floor(i*40/opt.rate)
  const channels=pair.map(m=>{
   if(i%(opt.rate/40)===0&&(block===0||block>=3))m.press(keys[block])
   const start=m.acceptedSteps(),ptr=m.render(1)
   assert(ptr)
   return {steps:m.acceptedSteps()-start,edges:m.edges(),out:Array.from(new Float64Array(m.memory.buffer,ptr,2))}
  })
  const [a,b]=channels,err=Math.max(...a.out.map((v,j)=>Math.abs(v-b.out[j])))
  const events={substep:a.steps!==b.steps,edge:a.edges!==b.edges,volt:err>.001,large:err>.1}
  for(const [type,occurred] of Object.entries(events))if(occurred&&!first[type]){
   const largest=p.outer.map((node,k)=>[node,Math.abs(pair[0].voltage(k)-pair[1].voltage(k))]).sort((a,b)=>b[1]-a[1]).slice(0,4)
   first[type]={frame:i,ms:i*1000/opt.rate,channels,largest}
  }
  series.push(err)
 }
 const row={opt,first,above100mV:series.filter(e=>e>.1).length,max:Math.max(...series)}
 assert.equal(row.max,max)
 console.log(opt.rate,opt.speaker,Object.fromEntries(Object.entries(first).map(([k,v])=>[k,[v.frame,v.largest[0][0]]])),row.above100mV)
 report.push(row)
}
fs.writeFileSync(__dirname+'/schur-events.json',JSON.stringify(report,null,2))
