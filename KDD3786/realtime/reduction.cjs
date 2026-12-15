const {circuitPlan,makeBoard}=require('./compile'),solve=require('../transient'),data=require('../KDD3786.json'),fs=require('node:fs')
const mod=new WebAssembly.Module(fs.readFileSync(__dirname+'/mna.wasm'))
const rate=+(process.argv[2]||48000)
const opt={tone:0,mode:1,style:5,W1:85,W2:85,W3:45,W4:0,rate}
const plan=circuitPlan(data,opt,solve)
function sample(key,reduced){
 const m=makeBoard(mod,plan)
 m.reducePitch(reduced)
 const t0=performance.now()
 m.press(key)
 const t=performance.now()
 let n=0,l=0,r=0
 for(let i=0;i<8;i++){
  const frames=Math.round(rate/80)
  const ptr=m.render(frames)
  if(!ptr)throw Error('convergence '+i)
  const a=new Float64Array(m.memory.buffer,ptr,2*frames)
  for(let j=0;j<frames;j++){l+=a[2*j]**2;r+=a[2*j+1]**2;n++}
 }
 const elapsed=performance.now()-t
 const result=[key,m.pitchReduced(),m.edges(),Math.round(t-t0),Math.round(elapsed),Math.sqrt(l/n).toFixed(3),Math.sqrt(r/n).toFixed(3)]
 m.press(0)
 if(!m.render(512))throw Error('release')
 const off=m.edges()
 if(!m.render(512)||m.edges()!=off)throw Error('still oscillating')
 console.log(result.join(' '))
}
for(let key of [21,1,10,30,37])for(let reduced of [0,1])sample(key,reduced)
