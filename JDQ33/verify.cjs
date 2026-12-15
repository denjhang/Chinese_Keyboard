const fs=require('fs'),assert=require('assert/strict')
const start=performance.now()
require('./voice');require('./calibration');require('./reference-bank')
const render=require('./realtime')
const bass=process.argv.includes('--bass')
if(bass)require('./bass-bank')
const base=bass?'bass-wasm':'wasm'
const results=[]
function measure(y,hz){
 let sum=0,sq=0
 const n=y.length-4800
 for(let j=4800;j<y.length;j++){sum+=y[j];sq+=y[j]*y[j]}
 // Phase drift between the first and last 0.1 s with a Hann window.
 function angle(a){
   let x=0,z=0
   for(let i=0;i<4800;i++){
      const s=y[a+i]*(1-Math.cos(2*Math.PI*i/4800))
      const phi=(a+i)*hz*2*Math.PI/48000
      x+=s*Math.cos(phi);z-=s*Math.sin(phi)
   }
   assert(Math.hypot(x,z)>1)
   return Math.atan2(z,x)
 }
 const delta=angle(19200)-angle(4800)
 return [hz+Math.atan2(Math.sin(delta),Math.cos(delta))/(2*Math.PI*.3),Math.sqrt(sq/n-(sum/n)**2)]
}
for(let k=1;k<=32;k++)for(let i=0;i<5;i++){
 const [f,y]=(bass?bass33.bank:ngBank)[(k-1)*5+i]
 const r=Math.sqrt(y.reduce((s,v)=>s+v*v,0)/256)
 const {frequency,sound}=render(k,i,48000,.5,{bass})
 const [g,s]=measure(sound,frequency)
 assert(Math.abs(g-frequency)<.1)
 results.push([k,i+1,f,r,g,s,Math.abs(1200*Math.log2(g/f)),100*Math.abs(s/r-1),+params33.anchors.includes(k)])
}
function stats(rows){return {count:rows.length,cents:Math.max(...rows.map(a=>a[6])),rmsPct:Math.max(...rows.map(a=>a[7]))}}
const report={seconds:(performance.now()-start)/1000,all:stats(results),holdout:stats(results.filter(a=>!a[8]))}
const lfo=render.lfo(48000,2),edges=[]
for(let j=1;j<lfo.length;j++)if(lfo[j]>0&&lfo[j-1]<0)edges.push(j)
report.lfoHz=48000*(edges.length-1)/(edges.at(-1)-edges[0])
report.lfoPct=100*Math.abs(report.lfoHz/require('./long-1.json')[0].c1-1)
assert(report.lfoPct<5)
fs.writeFileSync(base+'-check.csv','key,voice,ngHz,ngV,wasmHz,wasmV,cents,rmsPct,anchor\n'+results.map(a=>a.join(',')).join('\n')+'\n')
fs.writeFileSync(base+'-report.json',JSON.stringify(report,null,2))
console.log(report)
assert(report.seconds<80&&report.all.cents<=10&&report.all.rmsPct<=5)
