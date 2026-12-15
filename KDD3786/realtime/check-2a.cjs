// Independent runs of the full transient and C13 reduction, same contact and load.
const fs=require('node:fs'),assert=require('node:assert/strict')
const {circuitPlan,makeBoard}=require('./compile')
const module2A=new WebAssembly.Module(fs.readFileSync(__dirname+'/mna.wasm'))
const options={rate:9600,tone:0,mode:1,style:5,W1:85,W2:85,W3:45,W4:0,W5:85,feedback2A:true,candidate2A:true}
const plan=circuitPlan(require('../KDD3786.json'),options,require('../transient'))
const finer=circuitPlan(require('../KDD3786.json'),{...options,substeps:160},require('../transient'))
function run(key,reduced){
 const m=makeBoard(module2A,reduced==='fine'?finer:plan)
 m.reducePitch(+(reduced===true))
 assert(m.render(10))
 m.press(key)
 let valid=0,initial=0,elapsed=0
 for(let i=0;i<10;i++){
  const t=performance.now()
  assert(m.render(240))
  elapsed+=performance.now()-t
  valid+=m.pitchReduced()
  if(i===1)initial=m.edges()
 }
 const edges=m.edges()-initial
 assert(edges>0)
 return {edges,hz:edges/(16*.2),valid,elapsed}
}
const rows=[]
for(let key=1;key<=37;key++){
 const full=run(key,false),fast=run(key,true)
 const cents=1200*Math.log2(fast.edges/full.edges)
 const fine=[1,4,10,16,21,28,37].includes(key)?run(key,'fine'):null
 rows.push({key,full,fast,cents,fine,matchedCents:fine?1200*Math.log2(fast.edges/fine.edges):null})
 console.log(key,full.edges,fast.edges,fast.valid,cents.toFixed(2))
}
const summary={maxCents:Math.max(...rows.map(x=>Math.abs(x.cents))),valid:rows.filter(x=>x.fast.valid===10).length}
console.log(summary)
fs.writeFileSync(__dirname+'/check-2a.json',JSON.stringify({options,summary,rows},null,2))
assert.equal(summary.valid,37)
assert(summary.maxCents<15)
