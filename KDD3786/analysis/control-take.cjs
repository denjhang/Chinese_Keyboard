// Uninterrupted SK21, contact switching driven only by the shared CAD.
const fs=require('node:fs'),assert=require('node:assert/strict')
const {circuitPlan,controlChanges}=require('../realtime/compile')
const {renderContacts,encodeStereo}=require('../realtime/render')
const board=require('../KDD3786.json'),solver=require('../transient')
const mod=new WebAssembly.Module(fs.readFileSync(__dirname+'/../realtime/mna.wasm'))
const opt={rate:48000,feedback2A:true,candidate2A:true,mode:1,tone:0,style:5,W1:70,W2:70,W3:75,W4:100,W5:85}
const plan=circuitPlan(board,opt,solver),events=[[0,21]]
const actions=[[400,{W4:0}],[800,{tone:1}],[1200,{tone:2,mode:0}],[1600,{tone:3,style:4}],
 [2000,{tone:4}],[2400,{tone:5}],[2800,{tone:0,W4:100,mode:1,style:5}]]
let prev=plan,settings={...opt}
for(const [ms,change] of actions){
 const next=circuitPlan(board,Object.assign(settings,change),solver)
 const delta=controlChanges(prev,next)
 assert(delta.length)
 events.push([ms*48,delta])
 prev=next
}
assert.equal(controlChanges(prev,plan).length,0)
events.push([3200*48,0])
const {samples,peak,edges}=renderContacts(mod,plan,events,3400*48)
assert(peak<=1e-8&&edges>7000)
const {output,scale}=encodeStereo(samples,48000)
fs.writeFileSync(__dirname+'/control-take.wav',Buffer.from(output))
fs.writeFileSync(__dirname+'/control-take.json',JSON.stringify({opt,actions,events,peak,edges,scale},null,2))
console.log(peak,edges,scale)
