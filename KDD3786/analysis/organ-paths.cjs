// Each run keeps the full load, including the other potentiometers at their stops.
const fs=require('node:fs'),assert=require('node:assert/strict')
const {circuitPlan,makeBoard}=require('../realtime/compile')
const data=require('../KDD3786.json'),solver=require('../transient')
const mod=new WebAssembly.Module(fs.readFileSync(__dirname+'/../realtime/mna.wasm'))
const rate=48000,rows=[]
const [nominal,pcb]=data.parts.C91.variants.map(v=>v.F)
assert.equal(nominal,data.parts.C91.params.F)
for(const [name,W1,W2,W4] of [['baseline',85,85,0],['floor',0,0,0],['main',85,0,0],['accomp',0,85,0],['mand',0,0,85],['mand_B',0,0,85],['low',5,5,5]]){
 data.parts.C91.params.F=name==='mand_B'?pcb:nominal
 const opt={tone:0,mode:1,style:5,W1,W2,W3:45,W4,W5:50,rate}
 const plan=circuitPlan(data,opt,solver),m=makeBoard(mod,plan)
 const blocks=[],beats=[]
 const nodes=['F4','PLUCK','MG','MO','MW','LINPUT','VIB','ME']
 const ids=nodes.map(n=>plan.outer.indexOf(n))
 assert(ids.every(i=>i>=0))
 const probe=new Float32Array(120*80*ids.length)
 for(let k=0;k<120;k++){
  if(k===0)m.press(21)
  const steps=name.startsWith('mand')?80:1
  for(let s=0;s<steps;s++){
   const p=m.render(480/steps)
   assert(p,name+' '+k)
   const a=new Float64Array(m.memory.buffer,p,960/steps)
   assert(a.every(Number.isFinite))
   blocks.push(Buffer.from(Float32Array.from(a).buffer))
   if(steps>1)ids.forEach((id,j)=>probe[(80*k+s)*ids.length+j]=m.voltage(id))
  }
  beats.push(['TRIG','BEATP','HC','CE','VIB'].map(n=>m.voltage(plan.outer.indexOf(n))))
 }
 fs.writeFileSync(__dirname+'/paths-'+name+'.bin',Buffer.concat(blocks))
 if(name.startsWith('mand'))fs.writeFileSync(__dirname+'/paths-probe-'+name+'.bin',Buffer.from(probe.buffer))
 rows.push({name,opt,edges:m.edges(),beats,nodes,C91_F:data.parts.C91.params.F})
 console.log(name,m.edges())
}
fs.writeFileSync(__dirname+'/paths-meta.json',JSON.stringify(rows))
