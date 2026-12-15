// Test the electrical origin of each modulation without forcing either oscillator.
const fs=require('node:fs'),assert=require('node:assert/strict')
const {circuitPlan,makeBoard}=require('../realtime/compile')
const data=require('../KDD3786.json'),solve=require('../transient')
const {opt,C91_F}=require('./organ-mix.json').mix_photo
data.parts.C91.params.F=C91_F
const wasm=new WebAssembly.Module(fs.readFileSync(__dirname+'/../realtime/mna.wasm'))
const nodes=['CLK3','TRIG','VIB','ME','MO','V9','LSP','RSP']
const rows=[]
for(const change of [{},{W3:15},{W5:25},{mode:0},{tone:1}]){
 const settings={...opt,...change}
 const plan=circuitPlan(data,settings,solve),m=makeBoard(wasm,plan)
 const ids=nodes.map(k=>plan.outer.indexOf(k))
 assert(ids.every(i=>i>=0))
 const prev=nodes.map(()=>0),edges=nodes.map(()=>[])
 const raw=new Float32Array(settings.rate*2*4)
 m.press(21)
 for(let i=0;i<settings.rate*2;i++){
  assert(m.render(1))
  const v=ids.map(k=>m.voltage(k))
  for(let j=0;j<4;j++){
   if(prev[j]<4.5&&v[j]>=4.5&&i>settings.rate*.25&&(!edges[j].length||i-edges[j].at(-1)>.01*settings.rate))edges[j].push(i)
   prev[j]=v[j]
  }
  raw.set([v[3],v[4],v[5]-v[6],v[5]-v[7]],4*i)
 }
 const result={change,clocks:{}}
 for(let j=0;j<4;j++){
  const t=edges[j]
  result.clocks[nodes[j]]={Hz:t.length>1?(t.length-1)*settings.rate/(t.at(-1)-t[0]):null,edges:t}
 }
 console.log(change,...Object.values(result.clocks).map(c=>c.Hz?.toFixed(3)))
 fs.writeFileSync(__dirname+'/isolate-'+rows.length+'.f32',Buffer.from(raw.buffer))
 rows.push(result)
}
fs.writeFileSync(__dirname+'/clock-isolation.json',JSON.stringify({opt,C91_F,rows},null,2))
