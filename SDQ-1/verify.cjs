const assert=require('node:assert/strict'),S=require('./circuit'),net=require('./netlist')
const p=S.create()
assert.ok(p.rw1>=0&&p.rw1<=10000)
const board=net(p,5,false,.4)
for(const [pattern,count] of [[/^QBG/gm,11],[/^C1_/gm,13],[/^D1_/gm,4],[/^R1_/gm,23],[/^R2_/gm,28],[/^Rkey/gm,29]]){
 assert.equal(board.match(pattern).length,count)
}
function run(p,flute=false,key=5,cuts=[],volume=.4){
 const e=new S.Engine(p,key,flute,volume,48000,cuts)
 e.rms=S.measure(e)
 return e
}
for(let i=0;i<29;i++){
 const m=S.solve(p,i,false)
 assert.ok(Math.abs(m.freq-275*2**((i-5)/12))<.05)
 for(let j=0;j<28;j++){
   const q=S.create()
   q.ladder[j]+=500
   const f=S.solve(q,i,false).freq
   assert.ok(j<28-i?f<m.freq:f===m.freq)
 }
 for(const high of [false,true]){
   const e=run(p,high,i)
   assert.ok(e.rms>.1&&e.rms<1)
   assert.equal(e.edges,e.first.edges)
   assert.equal(e.second.edges,Math.floor(e.edges/2))
   assert.ok(e.model.freq===m.freq*(high?2:1))
 }
}
const a=run(p)
assert.ok(Math.abs(a.model.lfo.hz-5.1)<.02)
assert.ok(run({...p,c1:p.c1*2}).model.lfo.hz<a.model.lfo.hz)
assert.ok(run({...p,c3:12e-9}).model.freq<a.model.freq)
assert.ok(run({...p,c13:10e-6}).rms<a.rms)
assert.equal(run({...p,c6:0}).first.edges,0)
assert.equal(run({...p,c9:0}).second.edges,0)
assert.equal(run(p,false,5,[7]).mod,0)
assert.ok(run(p,true,5,[3]).rms>.1)
for(let i=0;i<7;i++)assert.equal(run(p,false,5,[i]).rms,0)
assert.equal(run(p,false,5,[],0).rms,0)
console.log('PASS board inventory, 29 keys, 812 ladder dependencies, 58 signal paths, LFO, coupling, cuts, output')

