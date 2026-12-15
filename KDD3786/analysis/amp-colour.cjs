const fs=require('node:fs'),assert=require('node:assert/strict')
const {circuitPlan,makeBoard}=require('../realtime/compile'),solve=require('../transient')
const {renderContacts,radiatedPressure}=require('../realtime/render')
const data=require('../KDD3786.json'),a=require('./contact-audit.json')
const {opt,C91_F}=require('./organ-mix.json').mix_photo
const [id,parameter,value,file]=process.argv.slice(2)
data.parts.C91.params.F=C91_F
const options={...opt,speaker:'shared'}
if(id==='omit')options.ampBuild=parameter
else if(id!=='drawing'){
 const p=data.parts[id].params
 assert(p[parameter]>0)
 p[parameter]*=Number(value)
}
const plan=circuitPlan(data,options,solve)
const mod=new WebAssembly.Module(fs.readFileSync(__dirname+'/../realtime/mna.wasm'))
const m=makeBoard(mod,plan)
const dc=Object.fromEntries(['V9','LIN','LE','LLO','LHI','LOUT'].map(n=>{
 const i=plan.outer.indexOf(n);assert(i>=0);return [n,m.voltage(i)]
}))
const run=renderContacts(mod,plan,a.events.map(([ms,k])=>[ms*48,k]),a.duration_ms*48)
const pa=radiatedPressure(run.velocity,plan)
assert(run.peak<=1e-8&&run.edges>9500&&run.edges<11000)
assert(pa.every(Number.isFinite))
fs.writeFileSync(file,Buffer.from(pa.buffer))
console.log(JSON.stringify({id,parameter,factor:+value,actual:data.parts[id]?.params[parameter],dc,edges:run.edges,residual:run.peak}))
