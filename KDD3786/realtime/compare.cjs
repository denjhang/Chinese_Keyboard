const fs=require('node:fs'),assert=require('node:assert/strict'),path=require('node:path')
const {circuitPlan,makeBoard}=require('./compile'),solve=require('../transient'),data=require('../KDD3786.json')
const {renderContacts,encodeStereo}=require('./render')
const mod=new WebAssembly.Module(fs.readFileSync(path.join(__dirname,'mna.wasm')))
const options={tone:0,mode:1,style:5,W1:85,W2:85,W3:45,W4:0,W5:50,rate:48000}
const plan=circuitPlan(data,options,solve)
const m=makeBoard(mod,plan)
const voltages=Object.fromEntries(['V9','V8','VS','ROUT','LOUT'].map(k=>[k,m.voltage(plan.outer.indexOf(k))]))
const events=[[48,21],[38400,0]]
const t=performance.now(),{samples,trace,peak,edges}=renderContacts(mod,plan,events,43200)
const ms=performance.now()-t
let sampled=0,rises=0,releaseEdges=0
for(let i=2;i<trace.length;i+=2){
 if(trace[i]>4.5&&trace[i-2]<=4.5){if(i<76800)sampled++;else if(i>78000)releaseEdges++}
 if(i<76800&&trace[i+1]>4.5&&trace[i-1]<=4.5)rises++
}
console.log({edges,sampled,rises,releaseEdges,peak})
assert(peak<=1e-8&&edges>1900&&edges<2300&&releaseEdges===0)
assert(Math.abs(edges/16-rises)<2)
const {output,scale}=encodeStereo(samples,48000)
const rms=[0,1].map(c=>Math.sqrt(samples.slice(0,76800).reduce((s,x,i)=>s+(i%2===c?x*x:0),0)/38400))
const ref=require('../spice/report.json')
const report={options,events,ms,cost:ms/900,voltages,peak,edges,rises,releaseEdges,scale,rms,spiceRms:ref.rms_V,spiceEdges:ref.clock_edges}
console.log(report)
fs.writeFileSync(path.join(__dirname,'compare.json'),JSON.stringify(report,null,2))
fs.writeFileSync(path.join(__dirname,'wasm.wav'),Buffer.from(output))
const short=renderContacts(mod,plan,events,3072)
data.parts.R22.params.ohm*=2
const changed=renderContacts(mod,circuitPlan(data,options,solve),events,3072)
assert(changed.samples.some((x,k)=>k%2&&Math.abs(x-short.samples[k])>.01))
console.log('R22 sensitivity passed')
