const fs=require('node:fs'),assert=require('node:assert/strict')
const {circuitPlan}=require('../realtime/compile'),solve=require('../transient'),data=require('../KDD3786.json')
const {renderContacts,radiatedPressure,encodeStereo}=require('../realtime/render')
const mod=new WebAssembly.Module(fs.readFileSync(__dirname+'/../realtime/mna.wasm'))
const audit=require('./contact-audit.json')
const photo=process.argv.includes('--photo')
const source=require('./organ-mix.json').mix_photo
const opt=photo?source.opt:{tone:0,mode:1,style:5,W1:85,W2:85,W3:45,W4:0,W5:50,rate:48000}
if(photo)data.parts.C91.params.F=source.C91_F
const shared=process.argv.includes('--shared')
const prefix=photo?'photo-':'driver-'
const results={}
for(const speaker of (shared?['shared']:['free','sealed'])){
 const plan=circuitPlan(data,{...opt,speaker},solve)
 const a=renderContacts(mod,plan,audit.events.map(([t,k])=>[48*t,k]),48*audit.duration_ms)
 const pressure=radiatedPressure(a.velocity,plan)
 const scales={}
 for(const [name,signal] of [['pressure',pressure],['volts',a.samples]]){
  const {output,scale}=encodeStereo(signal,opt.rate,photo?.001:2)
  scales[name]=scale
  fs.writeFileSync(__dirname+'/'+prefix+speaker+'-'+name+'.wav',Buffer.from(output))
 }
 assert(a.peak<=1e-8&&a.edges>9500&&a.edges<11000)
 results[speaker]={scales,edges:a.edges,peak:a.peak,drivers:plan.speakers}
 console.log(speaker,results[speaker].scales)
}
fs.writeFileSync(__dirname+'/'+prefix+(shared?'shared-':'')+'contacts.json',JSON.stringify({opt,C91_F:data.parts.C91.params.F,results},null,2))
