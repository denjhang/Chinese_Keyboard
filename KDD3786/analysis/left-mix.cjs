// Reconstruct the branch currents from node probes, independently of MNA stamps.
const fs=require('node:fs'),assert=require('node:assert/strict')
const data=require('../KDD3786.json'),solver=require('../transient')
const {circuitPlan,makeBoard}=require('../realtime/compile')
const wasm=new WebAssembly.Module(fs.readFileSync(__dirname+'/../realtime/mna.wasm'))
const p=data.parts,rate=48000
const opt={rate,tone:0,mode:1,style:5,W1:70,W3:75,W5:85,feedback2A:true,candidate2A:true}
const rows=[]
for(const W2 of [0,85])for(const W4 of [0,85]){
 const plan=circuitPlan(data,{...opt,W2,W4},solver),m=makeBoard(wasm,plan)
 const ids=['MA','LV','LINPUT','LIN','V9','LSP'].map(n=>plan.outer.indexOf(n))
 assert(ids.every(i=>i>=0))
 const probe=()=>ids.map(i=>m.voltage(i))
 const start=probe(),{F,ESR}=p.CL1.params
 let state=start[2]-start[3],maxKcl_A=0
 const ci=plan.components.filter(e=>!e[0]&&e[1]===1).findIndex(e=>e[2]===ids[3]&&e[3]===ids[2])
 assert(ci>=0&&Number.isNaN(m.capCurrent(-1)))
 let splitFrames=0,maxRegularError_A=0,maxSplitError_A=0
 const sums=[0,0,0,0]
 for(let k=0;k<rate/4;k++){
  if(k===48)m.press(21)
  const before=m.acceptedSteps(),a=m.render(1);assert(a)
  const steps=(m.acceptedSteps()-before)>>>0
  assert(steps>=1)
  const [ma,lv,mix,lin,v9,lsp]=probe()
  const pluck=(ma-mix)/p.R96.params.ohm,rhythm=(lv-mix)/p.R97.params.ohm
  const predicted=(mix-lin-state)/(ESR+1/(rate*F))
  // CL1 is stamped LIN -> LINPUT. KCL here uses the opposite sign.
  const cap=-m.capCurrent(ci)
  const diff=Math.abs(cap-predicted)
  if(steps===1)maxRegularError_A=Math.max(maxRegularError_A,diff)
  else {splitFrames++;maxSplitError_A=Math.max(maxSplitError_A,diff)}
  state=mix-lin-ESR*cap
  const residual=pluck+rhythm-cap-1e-9*mix
  maxKcl_A=Math.max(maxKcl_A,Math.abs(residual))
  assert.equal(v9-lsp,new Float64Array(m.memory.buffer,a,2)[0])
  if(k>=rate/20)[pluck,rhythm,cap,v9-lsp].forEach((v,i)=>sums[i]+=v*v)
 }
 const [R96_A,R97_A,CL1_A,left_V]=sums.map(s=>Math.sqrt(s/(rate/5)))
 rows.push({W2,W4,splitFrames,maxRegularError_A,maxSplitError_A,maxKcl_A,R96_A,R97_A,CL1_A,left_V})
 console.log(rows.at(-1))
 assert(maxKcl_A<1e-8)
 assert(maxRegularError_A<1e-12)
}
fs.writeFileSync(__dirname+'/left-mix.json',JSON.stringify({opt,rows},null,2))
