const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict')
const read=f=>fs.readFileSync(__dirname+'/'+f,'utf8')
let panel
const registry={},urls=new Map(),tasks=[],sounds=[]
let serial=0,now=0
const sent=[],plans=[]
const el=id=>registry[id]??={id,disabled:id==='abortKeys'||id==='renderKeys',after(o){if(id==='stage')panel=o},addEventListener(e,f){this[e]=f}}
class Worker {
 constructor(id){
  const scope=this.scope={performance,postMessage:data=>tasks.push(()=>this.onmessage({data}))}
  vm.runInNewContext(urls.get(id),scope)
 }
 postMessage(data){if(data.plan)plans.push(data.plan);if(data.contacts)sent.push(...data.contacts);this.scope.onmessage({data})}
 terminate(){}
}
const ctx={get currentTime(){return now},destination:{},createBuffer(ch,n,rate){
 assert.equal(ch,2);assert.equal(rate,9600)
 const tracks=[new Float32Array(n),new Float32Array(n)]
 return {tracks,getChannelData:i=>tracks[i]}
},createBufferSource(){return {connect(){},start(time){assert(time>=now);sounds.push(this.buffer.tracks)},stop(){}}}}
const context={ctx,audio(){},stopAll(){},contacts:{active:()=>false},microphone:null,document:{createElement:()=>({})},$:el,
 val:id=>({liveRate:9600,main:85,acc:85,tempo:117.5,mand:0,volts:9,lfo:6.5})[id],
 idx:id=>({tone:0,styleSel:5,mode:1})[id],circuit:{open:new Set()},powered:true,held:-1,last:0,
 performance,clearTimeout(){},setTimeout(fn,ms){tasks.push(()=>{now+=ms/1000;fn()})},atob,Worker,
 URL:{createObjectURL:blob=>{const id='blob:'+serial++;urls.set(id,blob.body);return id},revokeObjectURL:id=>urls.delete(id)},Blob:class{constructor(items){this.body=items[0]}}}
vm.runInNewContext(['../circuit.js','../transient.js','wasm.js','compile.js','render.js','clock-port-data.js','../analysis/live-cost.js','live.js'].map(read).join('\n;')+';this.live=liveCircuit',context)
const table=panel.innerHTML.split('<tbody>')[1].split('</tbody>')[0]
assert.equal(table.match(/<tr>/g).length,16)
assert(!/NaN|undefined|Infinity/.test(table))
for(const row of require('../analysis/live-cost.json').rows)assert(table.includes('<td>'+row.iters+'</td>'))
el('liveAdaptive').checked=true
el('liveSwitch').onclick()
assert(context.live.active())
function blocks(n){const end=sounds.length+n;while(sounds.length<end){assert(tasks.length,el('liveStat').textContent);tasks.shift()()}}
blocks(2)
const initialPlans=plans.length
el('liveAdaptive').checked=false
blocks(2)
el('liveAdaptive').checked=true
blocks(2)
assert.equal(plans.length,initialPlans)
assert.equal(el('liveStat').textContent.includes('空档'),true)
assert.equal(plans.at(-1).localNewton,false)
el('localNewton').checked=true
el('localNewton').change()
blocks(2)
assert.equal(plans.at(-1).localNewton,true)
for(const key of [21,10,0]){
 assert(context.live.change(key))
 blocks(10)
 assert.equal(context.held,key?37-key:-1)
}
assert(sounds.every(pair=>pair.every(a=>a.every(Number.isFinite))))
assert(sounds.some(pair=>pair[1].some(x=>Math.abs(x)>.05)))
context.live.change(21)
blocks(2)
assert.equal(plans.at(-1).pulse,null)
el('pulseRefine').checked=true
el('pulseRefine').change()
blocks(5)
assert.equal(context.held,16)
assert.equal(plans.at(-1).pulse[3],1/768000)
assert.equal(plans.at(-1).pulse[0],plans.at(-1).outer.indexOf('VIB'))
assert(sounds.at(-1).every(track=>track.every(Number.isFinite)))
el('pulseRefine').checked=false
el('pulseRefine').change()
blocks(2)
assert.equal(plans.at(-1).pulse,null)
const starts=plans.length
const readVal=context.val,readIdx=context.idx
context.val=id=>id==='mand'?100:readVal(id)
context.idx=id=>({tone:3,styleSel:1,mode:0})[id]??readIdx(id)
el('tone').input()
el('tone').change()
blocks(3)
assert.equal(plans.length,starts)
assert.equal(context.held,16)
assert(sent.some(([,k])=>Array.isArray(k)&&k.length>4))
for(const mode of ['free','sealed','shared','resistor']){
 el('liveDriver').value=mode;el('liveDriver').change()
 assert.equal(el('liveMonitor').disabled,mode==='resistor')
 assert.equal(context.held,16)
 blocks(2)
 if(mode!=='resistor'){
  const before=serial
  el('liveMonitor').value='pressure'
  blocks(3)
  assert.equal(serial,before)
  assert(sounds.at(-1).every(track=>track.every(Number.isFinite)&&track.some(v=>Math.abs(v)>1e-4)))
 }
}
assert.equal(el('liveMonitor').value,'volts')
blocks(2)
sent.length=0
context.live.change({keys:[9,21,32]})
blocks(3)
assert.equal(context.held,28)
assert(sounds.at(-1).every(track=>track.every(Number.isFinite)))
sent.length=0
for(const key of [16,12,0])context.live.change(key)
blocks(5)
assert.deepEqual(sent.map(x=>x[1]),[16,12,0])
el('liveSwitch').onclick();assert(!context.live.active())
assert.equal(urls.size,0)
assert(el('renderKeys').disabled)
console.log('PASS: live Worker, legato, release, load changes, pressure monitoring, stop')
