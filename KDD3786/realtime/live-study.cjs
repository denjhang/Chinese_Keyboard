const {circuitPlan,makeBoard}=require('./compile'),solver=require('../transient'),data=require('../KDD3786.json'),fs=require('node:fs'),assert=require('node:assert/strict')
const mod=new WebAssembly.Module(fs.readFileSync(__dirname+'/mna.wasm'))
const opts={tone:0,mode:1,style:5,W1:85,W2:85,W3:45,W4:0,rate:9600}
const plan=circuitPlan(data,opts,solver)
const m=makeBoard(mod,plan)
assert.equal(m.specialization(),3)
m.reducePitch(1)
const rows=[]
const run=n=>{let p=m.render(n);assert(p,'failed at '+rows.length);const x=new Float64Array(m.memory.buffer,p,n*2);assert(x.every(Number.isFinite));return x}
run(240)
for(let key=1;key<=37;key++){
 const t=performance.now()
 m.press(key)
 const hit=performance.now()
 const start=m.edges(),dur=[]
 let l=0,r=0
 for(let k=0;k<8;k++){
  const before=performance.now(),a=run(240)
  dur.push(performance.now()-before)
  for(let j=0;j<a.length;j+=2){l+=a[j]**2;r+=a[j+1]**2}
 }
 const e=m.edges()-start
 assert(e>125,'no tone '+key)
 rows.push({key,edges:e,msFor200:dur.reduce((a,b)=>a+b),maxBlock:Math.max(...dur),keyMs:hit-t,reduced:m.pitchReduced(),left:Math.sqrt(l/1920),right:Math.sqrt(r/1920)})
 m.press(0);run(480)
 const after=m.edges();run(240);assert.equal(m.edges(),after)
}
console.log({maxBlock:Math.max(...rows.map(r=>r.maxBlock)),keys:rows.length,reduced:rows.filter(r=>r.reduced).length,underBudget:rows.filter(r=>r.msFor200<200).length,avg:rows.reduce((s,r)=>s+r.msFor200,0)/37,peak:m.residual()})
fs.writeFileSync(__dirname+'/live-study.json',JSON.stringify(rows,null,1))
