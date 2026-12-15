const {circuitPlan,makeBoard}=require('./compile')
const solve=require('../transient'),data=require('../KDD3786.json')
const fs=require('node:fs'),assert=require('node:assert/strict')
const mod=new WebAssembly.Module(fs.readFileSync(__dirname+'/mna.wasm'))
function probe(tone,rate,reduce){
 const opt={tone,mode:1,style:5,W1:85,W2:85,W3:45,W4:0,rate}
 const m=makeBoard(mod,circuitPlan(data,opt,solve))
 m.reducePitch(reduce)
 m.press(21)
 const sum=[0,0],frames=rate/40
 for(let i=0;i<8;i++){
  const p=m.render(frames)
  assert(p,'convergence '+tone)
  const v=new Float64Array(m.memory.buffer,p,2*frames)
  for(let j=0;j<v.length;j++)sum[j%2]+=v[j]*v[j]
 }
 assert(sum.every(x=>Number.isFinite(x)&&x>0))
 assert(m.edges()>0)
 return {rate,reduced:m.pitchReduced(),edges:m.edges(),rms:sum.map(x=>Math.sqrt(x/(8*frames)))}
}
const rows=[]
for(let tone=0;tone<6;tone++){
 const ref=probe(tone,48000,0)
 const tests=[probe(tone,48000,1),probe(tone,9600,1)]
 for(const t of tests){
  t.edgesDelta=t.edges-ref.edges
  t.rmsDeltaDb=t.rms.map((x,i)=>20*Math.log10(x/ref.rms[i]))
  console.log(tone,t.rate,t.edgesDelta,...t.rmsDeltaDb.map(x=>x.toFixed(2)))
 }
 rows.push({tone,ref,tests})
}
fs.writeFileSync(__dirname+'/live-error.json',JSON.stringify(rows,null,1))
