const assert=require('node:assert/strict'),fs=require('node:fs')
const {circuitPlan,makeBoard}=require('./compile'),data=require('../KDD3786.json'),solve=require('../transient')
const mod=new WebAssembly.Module(fs.readFileSync(__dirname+'/schur.wasm'))
const old=new WebAssembly.Module(fs.readFileSync(__dirname+'/mna.wasm'))
const rows=[]
for(const supplyB of [false,true]){
 const p=circuitPlan(data,{supplyB},solve)
 const m=makeBoard(mod,p)
 assert.equal(m.schurMode(1),supplyB?0:1)
}
for(let j=0;j<8;j++){
 const rate=j<4?9600:48000,speaker=['resistor','shared','sealed','free'][j%4]
 const opt={...require('../analysis/organ-mix.json').mix_photo.opt,rate,speaker,localNewton:!!(j&2),pulseRefine:!!(j&1),style:(j+5)%6,tone:j%6,mode:j%2}
 const d=structuredClone(data)
 d.parts.C91.params.F=5e-7
 if(j===2)d.parts.R22.params.ohm*=2
 const p=circuitPlan(d,opt,solve)
 const ms=[0,0],cpu=[0,0],pair=[makeBoard(mod,p),makeBoard(mod,p)]
 assert(pair[1].schurMode(1))
 const ref=makeBoard(old,p)
 const all=[...pair,ref]
 for(const m of all)m.reducePitch(+(rate===9600))
 const frames=rate/40
 const initial=all.map(m=>m.iterations(0))
 let max=0,maxNode=0,diff=0,base=0,motion=0
 const keys=[21,21,21,37,{keys:[9,21]},1,0,0]
 for(let k=0;k<keys.length;k++){
  const x=[]
  for(const i of (j+k)%2?[1,0,2]:[0,1,2]){
   const m=all[i]
   if(k===0||k>=3)m.press(keys[k])
   const usage=process.cpuUsage(),t=performance.now()
   const ptr=m.render(frames)
   if(i<2&&k){ms[i]+=performance.now()-t;const u=process.cpuUsage(usage);cpu[i]+=u.user+u.system}
   assert(ptr&&m.residual()<=1e-8)
   const arr=a=>new Float64Array(m.memory.buffer,a,frames*2)
   x[i]=[arr(ptr),arr(m.cones()),arr(m.probes())]
  }
  for(let c=0;c<3;c++)assert.deepEqual(x[0][c],x[2][c])
  for(let a=0;a<p.outer.length;a++)maxNode=Math.max(maxNode,Math.abs(pair[0].voltage(a)-pair[1].voltage(a)))
  for(let a=0;a<frames*2;a++){
   let dv=x[0][0][a]-x[1][0][a]
   max=Math.max(max,Math.abs(dv));diff+=dv*dv;base+=x[0][0][a]**2
   motion=Math.max(motion,Math.abs(x[0][1][a]-x[1][1][a]))
  }
 }
 const row={opt,ms,cpu,relative:Math.sqrt(diff/base),max,maxNode,motion,edges:pair.map(m=>m.edges()),steps:pair.map(m=>m.acceptedSteps()),iters:pair.map((m,i)=>m.iterations(0)-initial[i]),peak:pair.map(m=>m.residual())}
 console.log(j,row.edges,ms.map(Math.round),cpu,row.max,row.maxNode,row.relative)
 rows.push(row)
}
fs.writeFileSync(__dirname+'/schur.json',JSON.stringify(rows,null,2))
