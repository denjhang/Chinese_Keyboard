const assert=require('node:assert/strict'),f=require('./transient'),d=require('./KDD3786.json')
const all=Object.values(d.parts)
assert(all.every(p=>Object.values(p.params).some(Number.isFinite)))
assert.equal(d.jumpers.length,10)
for(let clock of [0,7040]){
 const a=f(d,{clock,ms:clock?2:1,W1:65,W2:68,W4:0,W3:37})
 assert.equal(a.q.length,27)
 assert(a.peak<1e-8)
 assert(a.samples.every(v=>v.every(Number.isFinite)))
 assert(a.q.every(q=>[q.Ib,q.Ic,q.Vbe,q.Vce].every(Number.isFinite)))
 const range=s=>{let z=a.samples.map(v=>v[a.names.indexOf(s)]);return Math.max(...z)-Math.min(...z)}
 if(clock)assert(range('F1')>5)
 console.log({clock,nodes:a.names.length,steps:a.samples.length,residual:a.peak,F1pp:range('F1'),iterations:a.iterations})
}
