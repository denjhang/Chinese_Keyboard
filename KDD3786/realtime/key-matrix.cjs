// Continuous legato per switch setting, preserving all capacitors between keys.
const fs=require('node:fs'),assert=require('node:assert/strict')
const {makeBoard,circuitPlan}=require('./compile'),board=require('../KDD3786.json'),solver=require('../transient')
const mod=new WebAssembly.Module(fs.readFileSync(__dirname+'/mna.wasm'))
const opt={rate:9600,feedback2A:true,candidate2A:true,localNewton:true,W1:70,W2:70,W3:75,W4:100,W5:85}
const groups=[],frames=240
for(let style=0;style<6;style++)for(let mode=0;mode<2;mode++)for(let tone=0;tone<6;tone++){
 const plan=circuitPlan(board,{...opt,style,mode,tone},solver)
 const m=makeBoard(mod,plan),keys=[]
 m.reducePitch(1)
 const ids=['V9','LSP','RSP','CLK3','TRIG'].map(n=>plan.outer.indexOf(n))
 assert(ids.every(i=>i>=0))
 const read=i=>m.voltage(ids[i])
 let clk=read(3)>4.5,hit=read(4)>4.5
 for(let j=0;j<=37;j++){
  const key=(j+1)%38,start=m.edges(),it=m.iterations(0),ticks=[]
  let triggers=0,clocks=0
  const sum=[0,0],sq=[0,0]
  for(let b=0;b<2;b++){
   const t=performance.now()
   if(!b)m.press(key)
   // Inspect digital controls and both speaker terminals at every frame.
   for(let i=0;i<frames;i++){
    const ptr=m.render(1)
    assert(ptr,JSON.stringify({style,mode,tone,key,b,i}))
    const pair=new Float64Array(m.memory.buffer,ptr,2)
    for(let k=0;k<2;k++){
     const v=pair[k]
     assert(Math.abs(v-(read(0)-read(1+k)))<1e-10)
     sum[k]+=v;sq[k]+=v*v
    }
    const c=read(3)>4.5,h=read(4)>4.5
    if(c&&!clk)clocks++
    if(h&&!hit)triggers++
    clk=c;hit=h
   }
   ticks.push(+(performance.now()-t).toFixed(3))
  }
  const n=frames*2
  const rms=sq.map((v,k)=>+Math.sqrt(Math.max(0,v/n-(sum[k]/n)**2)).toFixed(7))
  keys.push({key,edges:m.edges()-start,reduced:m.pitchReduced(),rms,triggers,clocks,iters:m.iterations(0)-it,ticks})
 }
 const g={style,mode,tone,residual:m.residual(),keys}
 groups.push(g)
 console.log(groups.length,style,mode,tone,keys.filter(k=>k.key&&!k.edges).length,keys.reduce((s,k)=>s+k.clocks,0))
 fs.writeFileSync(__dirname+'/key-matrix.json',JSON.stringify({opt,frames,groups}))
}
