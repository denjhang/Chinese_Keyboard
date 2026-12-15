const fs=require('node:fs'),assert=require('node:assert/strict'),crypto=require('node:crypto')
const {circuitPlan,makeBoard}=require('./compile'),data=require('../KDD3786.json'),solver=require('../transient')
const variant=process.argv[2]||'fill'
assert(['fill','all'].includes(variant))
const bytes=['mna','local-'+variant].map(n=>fs.readFileSync(__dirname+'/'+n+'.wasm'))
const mods=bytes.map(b=>new WebAssembly.Module(b))
const hash=b=>crypto.createHash('sha256').update(b).digest('hex')
const report={sha256:bytes.map(hash),length:bytes.map(b=>b.length),cases:[]}
assert.notEqual(...report.sha256)
for(let k=0;k<12;k++){
 const rate=k<8?9600:48000,supplyB=!!((k+(k>>2))&1),pulseRefine=!!(k&2)
 const opt={...require('../analysis/organ-mix.json').mix_photo.opt,rate,speaker:['resistor','sealed','free','shared'][k%4],feedback2A:k%3!==1,supplyB,pulseRefine,localNewton:k===5,tone:k%6,style:(k+2)%6,mode:k%2}
 const d=structuredClone(data)
 d.parts.C91.params.F=.5e-6
 if(k===3)d.parts.SP1.params.Sd*=.91
 const plan=circuitPlan(d,opt,solver)
 const pair=mods.map(m=>makeBoard(m,plan))
 assert.deepEqual(pair.map(m=>m.specialization()),[3,3])
 const duration=rate/40
 const snapshot=m=>Array.from(plan.outer,(_,i)=>m.voltage(i))
 assert.deepEqual(snapshot(pair[0]),snapshot(pair[1]))
 const cpu=[0,0],timings=[[],[]],digest=crypto.createHash('sha256')
 for(const m of pair)m.reducePitch(+(rate===9600))
 const keys=[21,21,21,21,37,{keys:[9,21]},1,0]
 for(let j=0;j<keys.length;j++){
  const tracks=[]
  for(const i of (k+j)%2?[1,0]:[0,1]){
   const m=pair[i]
   if(j===0||j>=4)m.press(keys[j])
   const usage=process.cpuUsage(),start=performance.now(),ptr=m.render(duration)
   timings[i].push(performance.now()-start)
   const elapsed=process.cpuUsage(usage)
   if(j)cpu[i]+=elapsed.user+elapsed.system
   assert(ptr&&m.residual()<=1e-8)
   tracks[i]=[ptr,m.cones(),m.probes()].map(addr=>Buffer.from(new Uint8Array(m.memory.buffer,addr,duration*16)))
  }
  for(let a=0;a<3;a++){
   assert(tracks[0][a].equals(tracks[1][a]),'case '+k+' block '+j+' signal '+a)
   digest.update(tracks[1][a])
  }
  assert.deepEqual(snapshot(pair[0]),snapshot(pair[1]))
  for(const prop of ['acceptedSteps','iterations','edges'])assert.equal(pair[0][prop](0),pair[1][prop](0))
 }
 const ms=timings.map(t=>t.slice(1).reduce((s,x)=>s+x,0))
 const row={opt,cpu,steps:pair[1].acceptedSteps(),frames:duration*keys.length,sha256:digest.digest('hex'),timings,ms,speedup:ms[0]/ms[1]}
 report.cases.push(row)
 console.log(k,row.frames,ms.map(Math.round),row.speedup.toFixed(2))
}
for(const rate of [9600,48000]){
 const rows=report.cases.filter(c=>c.opt.rate===rate)
 const sum=(key,i)=>rows.reduce((s,row)=>s+row[key][i],0)
 console.log(rate,'wall ms',sum('ms',0),sum('ms',1),'cpu us',sum('cpu',0),sum('cpu',1))
}
const altered=circuitPlan(data,{speaker:'shared'},solver)
altered.speakers[1][0]=altered.speakers[1][1]
assert.equal(makeBoard(mods[1],altered).specialization(),2)
fs.writeFileSync(__dirname+'/local-'+variant+'.json',JSON.stringify(report,null,2))
