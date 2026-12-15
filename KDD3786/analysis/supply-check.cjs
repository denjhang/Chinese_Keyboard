const fs=require('fs'),assert=require('node:assert/strict')
const {makeBoard,circuitPlan}=require('../realtime/compile')
const board=require('../KDD3786.json'),solve=require('../transient')
const mod=new WebAssembly.Module(fs.readFileSync(__dirname+'/../realtime/mna.wasm'))
const {opt,C91_F}=require('./organ-mix.json').mix_photo
board.parts.C91.params.F=C91_F
const runs=[]
for(const supplyB of [false,true]){
 const plan=circuitPlan(board,{...opt,supplyB,bjtProbe:'Q91.C'},solve)
 const m=makeBoard(mod,plan),nodes=['V8','V9','VIB','ME','CLK3','MO']
 const ids=nodes.map(n=>plan.outer.indexOf(n))
 assert(ids.every(i=>i>=0))
 const q=plan.probe
 assert.equal(q.nets[0],supplyB?'V9':'V8')
 assert.equal(board.parts.Q91.nets[0],'V8')
 assert.equal(board.parts.R95.nets[0],'V8')
 const edges=[[],[],[]],sum=nodes.map(()=>0)
 let prev=nodes.map(()=>0)
 m.press(21)
 for(let t=0;t<opt.rate;t++){
  assert(m.render(1))
  const v=ids.map(i=>m.voltage(i))
  assert.equal(m.transistorProbe(q.fast,q.junction,q.slot,0,0),v[+supplyB])
  if(t>=opt.rate/4){
   for(let i=0;i<3;i++)if(v[i+2]>=4.5&&prev[i+2]<4.5)edges[i].push(t+1)
   v.forEach((x,i)=>sum[i]+=x)
  }
  prev=v
 }
 const Hz=edges.map(e=>(e.length-1)*opt.rate/(e.at(-1)-e[0]))
 assert(Hz.every(x=>Number.isFinite(x)&&x>0))
 const means=Object.fromEntries(nodes.map((n,i)=>[n,sum[i]/(.75*opt.rate)]))
 runs.push({supplyB,means,Hz,edges,residual:m.residual()})
 console.log(supplyB,means,Hz)
}
fs.writeFileSync(__dirname+'/supply-check.json',JSON.stringify({opt,C91_F,rateNodes:['VIB','ME','CLK3'],runs},null,2))
