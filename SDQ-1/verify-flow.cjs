const fs=require('fs'),assert=require('assert/strict')
process.chdir(__dirname)
global.netlist=require('./netlist')
const p=require('./spice-params.json'),sheet=require('./diagram'),decode=require('./flow')
const bank=Function(fs.readFileSync('flow-bank.js','utf8')+';return flowBank')()
const display=new Set(),seen=new Set()
let residual=0
for(let i=0;i<58;i++){
 const k=i>>1,h=!!(i%2)
 const all=Array.from({length:8},(_,s)=>sheet(s,p,k,h))
 const data=decode(bank,k,h,p,all[0].parts)
 for(const s of all){
   for(const a of s.probes){display.add(a);assert.ok(data.V[a],a)}
   for(const r of s.roads){
     assert.ok(data.V[r.net],r.net)
     if(!r.id)continue
     seen.add(r.id)
     assert.ok(data.I[r.id],r.id)
     if(r.sign===2)assert.ok(data.I['e'+r.id.slice(1)])
   }
   assert.ok(!s.svg.includes('undefined'))
 }
 for(const stream of [...Object.values(data.I),...Object.values(data.V)])assert.ok(stream.every(Number.isFinite))
 for(let j=0;j<data.n;j++){
   const I=data.I
   const error=I.ry[j]+I.c1_13[j]+I.r1_23[j]
   assert.ok(Math.abs(I.e10[j]+I.e11[j]-I.c1_13[j])<.00015)
   residual=Math.max(residual,Math.abs(error))
   assert.equal(I[h?'rk1c':'rk1a'][j],0)
   assert.ok(I.rkey1[j]===0||!k)
 }
 assert.ok(Math.min(...data.I.ry)<0&&Math.max(...data.I.ry)>0)
}
console.log('58 traces, 8 sheets, branch count',seen.size,'node tags',display.size,'max speaker KCL residual',residual,'A')
console.log('missing:',Object.keys(sheet(1,p,5,false).parts).filter(k=>!seen.has(k)))
assert.ok(residual<.00015)
assert.equal(display.size,64)
for(const id of Object.keys(sheet(1,p,5,false).parts))assert.ok(seen.has(id),id)

