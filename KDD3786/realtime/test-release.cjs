const fs=require('node:fs'),assert=require('node:assert/strict')
const {makeBoard,circuitPlan}=require('./compile'),board=require('../KDD3786.json'),solver=require('../transient')
const mod=new WebAssembly.Module(fs.readFileSync(__dirname+'/mna.wasm'))
const {opt,groups,frames}=require('./key-matrix.json')
assert.equal(groups.length,72)
const results=[]
for(const {style,mode,tone,keys} of groups){
 if(!keys.at(-1).edges)continue
 const plan=circuitPlan(board,{...opt,style,mode,tone},solver)
 const m=makeBoard(mod,plan)
 m.reducePitch(1)
 for(let k=1;k<=37;k++){
  m.press(k)
  assert(m.render(frames*2))
 }
 m.press(0)
 const events=[]
 for(let i=0;i<opt.rate*.3;i++){
  const count=m.edges()
  assert(m.render(1))
  if(m.edges()>count)events.push(i+1)
 }
 assert.equal(events.filter(i=>i<=frames*2).length,keys.at(-1).edges)
 assert(m.residual()<=1e-8)
 results.push({style,mode,tone,events})
}
console.log(results)
fs.writeFileSync(__dirname+'/release.json',JSON.stringify({rate:opt.rate,ms:300,results},null,2))
