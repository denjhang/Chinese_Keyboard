const fs=require('node:fs'),assert=require('node:assert/strict')
const {circuitPlan}=require('../realtime/compile'),solve=require('../transient'),data=require('../KDD3786.json')
const {renderContacts,encodeStereo}=require('../realtime/render')
const mod=new WebAssembly.Module(fs.readFileSync(__dirname+'/../realtime/mna.wasm'))
const audit=require('./contact-audit.json')
const events=audit.events.map(([t,key])=>[t*48,key])
const results={}
// Slider positions inferred from ky250.jpg, not resistance measurements.
const probe=['transport','c62-5','c62','fine','finer'].find(tag=>process.argv.includes('--'+tag))
if(probe?.startsWith('c62'))data.parts.C62.params.F*=probe==='c62'?1.03:1.05
for(const [id,W4,variant,W5] of (probe?[['mix_'+probe,100,1,85]]:[['mix_photo',100,1,85],['mix_B',100,1,50],['mix_off',0,1,50],['mix_A',100,0,50]])){
 const opt={tone:0,mode:1,style:5,W1:70,W2:70,W3:75,W4,W5,rate:48000,feedback2A:true,candidate2A:true}
 if(probe==='transport')opt.transportIS='gate'
 if(probe==='fine'||probe==='finer')opt.substeps=probe==='fine'?64:128
 data.parts.C91.params.F=data.parts.C91.variants[variant].F
 const plan=circuitPlan(data,opt,solve)
 const {samples,peak,edges}=renderContacts(mod,plan,events,audit.duration_ms*48)
 assert(peak<=1e-8&&edges>9500&&edges<11000)
 const {output,scale}=encodeStereo(samples,48000)
 fs.writeFileSync(__dirname+'/contact-'+id+'.wav',Buffer.from(output))
 results[id]={opt,peak,edges,scale,C91_F:data.parts.C91.params.F,C62_F:data.parts.C62.params.F}
 console.log(id,edges,peak)
}
fs.writeFileSync(__dirname+'/organ-'+(probe||'mix')+'.json',JSON.stringify(results,null,2))
