const assert=require('node:assert/strict')
const {rows,opt}=require('../analysis/rhythm-cycle.json')
const expected=[[8,2,[1,3,6]],[8,1,[2,3,6]],[4,1,[2,3]],[4,null,[1,2,3]],[3,null,[1,2]],[2,null,[1]]]
assert.equal(rows.length,6)
for(const [i,row] of rows.entries()){
 const [period,shunt,triggers]=expected[i]
 assert.equal(row.style,i)
 assert.equal(row.period,period)
 assert(row.edges>0&&row.residual<1e-7)
 assert.equal(row.resets.length,3)
 const cycles=[]
 for(let j=0;j<2;j++){
  const start=row.resets[j],end=row.resets[j+1]
  assert.equal(end-start,period)
  const events=row.beats.slice(start,end)
  for(const [phase,b] of events.entries()){
   assert.deepEqual(b.state,phase===shunt?[]:[phase])
   assert.equal(b.resetHigh,phase===0?1:0)
   if(triggers.includes(phase))assert(b.trigHigh>opt.rate*.002&&b.trigVs>.03)
   else assert.equal(b.trigHigh,0)
   assert.equal(b.frame+b.n,row.beats[start+phase+1].frame)
   assert(b.rms.every(Number.isFinite))
   assert(b.rms[2]>0&&b.rms[3]>0)
  }
  const hit=events.flatMap((b,k)=>b.trig>4.5?[k]:[])
  assert.deepEqual(hit,triggers)
  cycles.push((row.beats[end].frame-row.beats[start].frame)/opt.rate)
 }
 console.log(i,cycles,triggers)
}
