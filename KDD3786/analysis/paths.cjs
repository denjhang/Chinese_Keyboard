const fs=require('node:fs'),assert=require('node:assert/strict')
const {circuitPlan,makeBoard}=require('../realtime/compile')
const data=require('../KDD3786.json'),solver=require('../transient')
const mod=new WebAssembly.Module(fs.readFileSync(__dirname+'/../realtime/mna.wasm'))
const audit=require('./contact-audit.json')
const {opt,C91_F}=require('./organ-mix.json').mix_photo
const nodes='VIB CLK3 TRIG ME MO PLUCK V9 LSP RSP V8 MIXAC LV LINPUT LIN LE LOUT MA PRE'.split(' ')
const frames=audit.duration_ms*48, events=new Map(audit.events.map(([t,k])=>[48*t,k]))
assert.equal(opt.rate,48000)
const cases=['base','mixCut','stiff','mixCutStiff','vibCut','vibCutMixCut','vibCutStiff','vibCutMixCutStiff','organCut']
const tag=process.argv[2]
if(!tag){
 const {spawn}=require('node:child_process')
 const queue=cases.slice()
 async function worker(){
  while(queue.length){
   const id=queue.shift()
   await new Promise((resolve,reject)=>{
    const p=spawn(process.execPath,[__filename,id],{stdio:'inherit'})
    p.on('error',reject)
    p.on('exit',code=>code===0?resolve():reject(Error(id+' '+code)))
   })
  }
 }
 Promise.all([worker(),worker(),worker()]).then(()=>{
  const rows=cases.map(id=>JSON.parse(fs.readFileSync(__dirname+'/paths-'+id+'.tmp')))
  fs.writeFileSync(__dirname+'/paths-factorial.json',JSON.stringify({frames,nodes,rows},null,2))
  for(const id of cases)fs.unlinkSync(__dirname+'/paths-'+id+'.tmp')
 })
}else{
 assert(cases.includes(tag))
 const changes={C91:{F:C91_F}}
 if(/vibCut/i.test(tag))changes.C21={F:1e-12}
 if(/mixCut/i.test(tag))changes.C103={F:1e-12}
 if(tag==='organCut')changes.C93={F:1e-12}
 if(/stiff/i.test(tag))Object.assign(changes,{C11:{F:.022,ESR:.01},C03:{F:.047,ESR:.01}})
 const d=structuredClone(data)
 for(const [k,v] of Object.entries(changes))Object.assign(d.parts[k].params,v)
 const options={...opt}
 const plan=circuitPlan(d,options,solver),m=makeBoard(mod,plan)
 const ids=nodes.map(n=>plan.outer.indexOf(n))
 assert(ids.every(i=>i>=0))
 const x=new Float32Array(frames*ids.length)
 for(let i=0;i<frames;i++){
  if(events.has(i))m.press(events.get(i))
  assert(m.render(1))
  for(let j=0;j<ids.length;j++)x[i*ids.length+j]=m.voltage(ids[j])
 }
 assert(x.every(Number.isFinite)&&m.residual()<=1e-8)
 fs.writeFileSync(__dirname+'/paths-'+tag+'.bin',Buffer.from(x.buffer))
 fs.writeFileSync(__dirname+'/paths-'+tag+'.tmp',JSON.stringify({tag,options,changes,edges:m.edges(),residual:m.residual()}))
 console.log(tag,m.edges())
}
