// Observe physical pins only. Never advance a counter from the test harness.
const fs=require('node:fs'),assert=require('node:assert/strict')
const {circuitPlan,makeBoard}=require('../realtime/compile')
const data=require('../KDD3786.json'),solve=require('../transient')
const mod=new WebAssembly.Module(fs.readFileSync(__dirname+'/../realtime/mna.wasm'))
const {opt,C91_F}=require('./organ-mix.json').mix_photo
const archive=process.argv.includes('--frame-reset')
if(archive)opt.resetSeconds=1/opt.rate
data.parts.C91.params.F=C91_F
const names=['V9','CLK3','RESET','TRIG','DOWN','ME','MO','LSP','RSP',...Array.from({length:10},(_,i)=>'S'+i)]
const rows=[],rate=opt.rate
for(const style of [0,1,2,3,4,5]){
 const plan=circuitPlan(data,{...opt,style},solve),m=makeBoard(mod,plan)
 const ids=names.map(n=>plan.outer.indexOf(n))
 assert(ids.every(i=>i>=0))
 const period=Number(data.parts.K3.nets[style].slice(1))
 const beats=[]
 let last=false,b
 m.press(21)
 for(let i=0;i<rate*6;i++){
  assert(m.render(1))
  const v=ids.map(id=>m.voltage(id)),hi=v[0]*data.parts.IC3.params.threshold
  const clk=v[1]>hi
  if(clk&&!last){
   if(b&&beats.filter(x=>x.reset).length>=3)break
   b={frame:i+1,reset:false,trig:0,trigHigh:0,trigVs:0,resetHigh:0,down:0,state:null,n:0,sum:[0,0,0,0],sq:[0,0,0,0]}
   beats.push(b)
  }
  last=clk
  if(!b)continue
  if(Math.max(v[2],m.resetSample())>hi){b.reset=true;b.resetHigh++}
  if(v[3]>4.5)b.trigHigh++
  b.trigVs+=Math.max(0,v[3]-.1)/rate
  b.trig=Math.max(b.trig,v[3]);b.down=Math.max(b.down,v[4])
  if(b.n===rate/100)b.state=v.slice(9).flatMap((x,j)=>x>hi?[j]:[])
  const sig=[v[5],v[6],v[0]-v[7],v[0]-v[8]]
  for(let j=0;j<4;j++){b.sum[j]+=sig[j];b.sq[j]+=sig[j]**2}
  b.n++
 }
 for(const b of beats){
  b.rms=b.sq.map((s,j)=>Math.sqrt(Math.max(0,s/b.n-(b.sum[j]/b.n)**2)))
  delete b.sum;delete b.sq
 }
 const resets=beats.flatMap((x,j)=>x.reset?[j]:[])
 console.log(style,period,resets,beats.map(x=>(x.state?.join('')||'-')+(x.trig>4.5?'*':'' )).join(' '))
 rows.push({style,period,resets,beats,edges:m.edges(),residual:m.residual()})
}
fs.writeFileSync(__dirname+(archive?'/rhythm-frame-reset.json':'/rhythm-cycle.json'),JSON.stringify({opt,C91_F,rms:['ME','MO','V9-LSP','V9-RSP'],rows},null,2))
