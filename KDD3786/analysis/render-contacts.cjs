const fs=require('node:fs'),assert=require('node:assert/strict')
const {circuitPlan}=require('../realtime/compile'),solve=require('../transient'),data=require('../KDD3786.json')
const {renderContacts,encodeStereo}=require('../realtime/render')
const mod=new WebAssembly.Module(fs.readFileSync(__dirname+'/../realtime/mna.wasm'))
const audit=require('./contact-audit.json')
const events=audit.events.map(([t,key])=>[t*48,key])
const results={}
for(const [id,W1,W2,W4] of [['baseline',85,85,0],['mand_B',0,0,85],['accomp',0,85,0]]){
 const opt={tone:0,mode:1,style:5,W1,W2,W3:45,W4,W5:50,rate:48000}
 data.parts.C91.params.F=data.parts.C91.variants[+(id==='mand_B')].F
 const plan=circuitPlan(data,opt,solve)
 const {samples,peak,edges}=renderContacts(mod,plan,events,audit.duration_ms*48)
 assert(peak<=1e-8&&edges>9500&&edges<11000)
 const {output,scale}=encodeStereo(samples,48000)
 fs.writeFileSync(__dirname+'/contact-'+id+'.wav',Buffer.from(output))
 results[id]={opt,peak,edges,scale,C91_F:data.parts.C91.params.F}
 console.log(id,edges,peak)
}
fs.writeFileSync(__dirname+'/contact-runs.json',JSON.stringify(results,null,2))
