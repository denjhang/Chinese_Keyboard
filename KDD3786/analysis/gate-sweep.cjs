// One physical parameter at a time. No drive source apart from the battery.
const fs=require('node:fs'),assert=require('node:assert/strict')
const {circuitPlan,makeBoard}=require('../realtime/compile')
const data=require('../KDD3786.json'),solver=require('../transient')
const mod=new WebAssembly.Module(fs.readFileSync(__dirname+'/../realtime/mna.wasm'))
const {opt,C91_F}=require('./organ-mix.json').mix_photo
const nodes='VIB ME MG MO PLUCK LINPUT V9 LSP RSP'.split(' ')
const cases=[['reference'],['Q91','BF',55],['Q91','BF',180],['Q92','BF',55],['Q92','BF',180],
 ['Q92','Is',1e-15],['Q92','Is',1e-13],['R92','ohm',71250],['R92','ohm',78750],
 ['R93','ohm',7125],['R93','ohm',7875],['R94','ohm',28500],['R94','ohm',31500],
 ['C91','F',4e-7],['C91','F',6e-7],['C92','F',37.6e-9],['C92','F',56.4e-9]]
const drive=process.argv.includes('--drive')
if(drive){
 nodes.push('LOUT','LHI','LLO','LIN','LE')
 cases.length=0
 for(const bf of [90,55])for(const w of [5,20,40,60,80,95,100])cases.push(['Q92','BF',bf,w])
}
const frames=480*50
const results=[]
for(const [id,param,value,W4=opt.W4] of cases){
 const d=structuredClone(data)
 d.parts.C91.params.F=C91_F
 if(param)d.parts[id].params[param]=value
 const plan=circuitPlan(d,{...opt,W4},solver),m=makeBoard(mod,plan)
 const ids=nodes.map(n=>plan.outer.indexOf(n))
 assert(ids.every(id=>id>=0))
 const rows=new Float32Array(frames*ids.length)
 for(let i=0;i<frames;i++){
  if(i===48)m.press(21)
  assert(m.render(1))
  for(let j=0;j<ids.length;j++)rows[i*ids.length+j]=m.voltage(ids[j])
 }
 assert(rows.every(Number.isFinite)&&m.edges()>1100&&m.edges()<1500)
 const tag=[id,param,value,drive?'W4-'+W4:null].filter(Boolean).join('-')
 fs.writeFileSync(__dirname+'/sweep-'+tag+'.bin',Buffer.from(rows.buffer))
 results.push({tag,id,param,value,W4,edges:m.edges(),residual_A:m.residual()})
 console.log(tag,m.edges())
}
fs.writeFileSync(__dirname+(drive?'/gate-drive.json':'/gate-sweep.json'),JSON.stringify({opt,C91_F,nodes,frames,results},null,2))
