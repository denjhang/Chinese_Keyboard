// Open-loop measurement procedure: the circuit is free running after a contact closes.
const fs=require('node:fs'), assert=require('node:assert/strict')
const {circuitPlan,makeBoard}=require('../realtime/compile')
const data=require('../KDD3786.json'),solve=require('../transient')
const mod=new WebAssembly.Module(fs.readFileSync(__dirname+'/../realtime/mna.wasm'))
const opt={rate:48000,tone:0,mode:1,style:5,W1:85,W2:85,W3:45,W4:0,W5:50,feedback2A:true}
const taps=require('../ladder.json')
function sweep(totals,ms){
 const d=structuredClone(data)
 totals.forEach((r,i)=>{
  const ohm=r-(totals[i-1]||0)
  assert(ohm>0)
  d.parts['RK'+(i+1)].params.ohm=ohm
 })
 const p=circuitPlan(d,opt,solve)
 return taps.map(({key,target},i)=>{
  const m=makeBoard(mod,p)
  assert(m.render(48))
  m.press(key)
  let prev=-1,first,last,n=0
  const before=m.edges()
  for(let t=0;t<48*ms;t+=960){
   assert(m.render(960))
   const v=new Float64Array(m.memory.buffer,m.probes(),1920)
   for(let j=0;j<960;j++){
    const val=v[j*2]
    if(t+j>=960&&prev<4.5&&val>=4.5){
     first??=t+j
     last=t+j;n++
    }
    prev=val
   }
  }
  const edges=m.edges()-before
  const hz=n>1?3000*(n-1)/(last-first):0
  const row={key,target,total:totals[i],ohm:d.parts['RK'+key].params.ohm,edges,n,hz,cents:hz?1200*Math.log2(hz/target):null}
  console.log(key,row.total,edges,n,hz.toFixed(2),row.cents?.toFixed(1))
  return row
 })
}
const mode=process.argv[2]||'original'
const file=name=>__dirname+'/keys-2A-'+name+'.json'
const totals=taps.map(r=>r.total)
if(mode==='half')totals.forEach((r,i)=>totals[i]=Math.round(r/2))
if(mode==='fit'){
 const points=['original','half'].flatMap(m=>require(file(m)).rows).filter(r=>r.hz).sort((a,b)=>a.total-b.total)
 taps.forEach(({target},i)=>{
  let j=points.findIndex(p=>p.hz<=target)
  if(j<0)j=points.length-1
  if(j===0)j=1
  const a=points[j-1],b=points[j]
  totals[i]=Math.round(a.total*(b.total/a.total)**(Math.log(target/a.hz)/Math.log(b.hz/a.hz)))
 })
}
if(mode==='candidate'){
 const rows=require(file('fit')).rows
 rows.forEach(({total,hz,target},i)=>{
  const a=rows[Math.max(0,i-1)],b=rows[Math.min(rows.length-1,i+1)]
  totals[i]=Math.round(total*(target/hz)**(Math.log(b.total/a.total)/Math.log(b.hz/a.hz)))
 })
}
if(mode==='hold'){
 opt.candidate2A=true
 require(file('candidate')).rows.forEach((r,i)=>totals[i]=r.total)
}
const ms=mode==='hold'?1000:['fit','candidate'].includes(mode)?240:100
const rows=sweep(totals,ms)
assert(rows.every((r,i)=>r.n>2&&(!i||r.hz<rows[i-1].hz)))
if(mode==='candidate')assert(rows.every(r=>Math.abs(r.cents)<5))
fs.writeFileSync(file(mode),JSON.stringify({opt,ms,rows},null,2))
