const {circuitPlan,makeBoard}=require('./compile'),solve=require('../transient'),data=require('../KDD3786.json'),fs=require('node:fs')
const mod=new WebAssembly.Module(fs.readFileSync(__dirname+'/mna.wasm'))
const opt={tone:0,mode:1,style:5,W1:85,W2:85,W3:45,W4:0,rate:48000}
for(const steps of [4,8,16]){
 const plan=circuitPlan(data,{...opt,substeps:steps},solve)
 const m=makeBoard(mod,plan)
 console.log(plan.setup,plan.components.length,['V9','VS','V8','ROUT','LOUT'].map(s=>m.voltage(plan.outer.indexOf(s))))
 m.press(21)
 let f=0,last=0,l=0,r=0,frames=0
 const start=[m.iterations(0),m.iterations(1)]
 const t=performance.now()
 for(let k=0;k<40;k++){
 const ptr=m.render(128)
 if(!ptr)throw Error('convergence '+k)
 const a=new Float64Array(m.memory.buffer,ptr,256),b=new Float64Array(m.memory.buffer,m.probes(),256)
 for(let i=0;i<256;i+=2){l+=a[i]**2;r+=a[i+1]**2;frames++;if(last<4.5&&b[i+1]>4.5)f++;last=b[i+1]}
 }
 const ms=performance.now()-t
 console.log({steps,ms,cost:ms*48/frames,f,rms:[Math.sqrt(l/frames),Math.sqrt(r/frames)],res:m.residual(),iterations:start.map((v,i)=>(m.iterations(i)-v)/frames)})
}
