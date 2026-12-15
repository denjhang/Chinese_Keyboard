// Run app handlers and the serialized Worker. Only the DOM and audio sink are mocks.
const vm=require('node:vm'),assert=require('node:assert/strict'),fs=require('node:fs')
const registry={},urls=new Map(),tasks=[],messages=[],sounds=[]
const values={liveRate:9600,main:65,acc:68,tempo:105,mand:0,volts:9,lfo:6.5,liveDriver:'resistor'}
const painter={scale(){},fillRect(){},fillText(){},moveTo(){},lineTo(){},beginPath(){},stroke(){}}
const el=id=>registry[id]??={id,value:values[id],selectedIndex:id==='mode'?1:0,clientWidth:700,
 disabled:['renderKeys','abortKeys'].includes(id),classList:{toggle(){}},getContext:()=>painter,
 matches:()=>false,closest:()=>({hidden:false}),after(){},append(){},replaceChildren(){},pause(){},
 addEventListener(k,f){this[k]=f}}
let now=0,serial=0
class Worker{
 constructor(url){
  this.scope={performance,postMessage:d=>tasks.push(()=>{if(!this.closed){messages.push(d);this.onmessage({data:d})}})}
  vm.runInNewContext(urls.get(url),this.scope)
 }
 postMessage(data){if(data.plan)Worker.plan=data.plan;this.scope.onmessage({data})}
 terminate(){this.closed=true}
}
class AudioContext{
 get currentTime(){return now}
 resume(){}
 createBuffer(ch,len,rate){
  assert.equal(ch,2);assert.equal(rate,9600)
  const tracks=[new Float32Array(len),new Float32Array(len)]
  return {tracks,getChannelData:i=>tracks[i]}
 }
 createBufferSource(){return {connect(){},start(){sounds.push(this.buffer.tracks)},stop(){}}}
}
const ctx={structuredClone,atob,performance,AudioContext,Worker,window:{addEventListener(){}},
 document:{getElementById:el,querySelector:el,querySelectorAll:()=>[],createElement:()=>({})},Option:class{},
 Blob:class{constructor(a){this.body=a[0]}},URL:{createObjectURL:b=>{const i='blob:'+serial++;urls.set(i,b.body);return i},revokeObjectURL:i=>urls.delete(i)},
 setTimeout(fn,t){tasks.push(()=>{now+=t/1000;fn()})},clearTimeout(){}}
const read=f=>fs.readFileSync(__dirname+'/../'+f,'utf8')
const source=['circuit.js','engine.js','app.js','transient.js','realtime/wasm.js','realtime/compile.js','realtime/render.js','realtime/panel.js','realtime/live.js'].map(read).join(';\n')
vm.runInNewContext(source+';this.live=liveCircuit;this.net=circuit;this.current=()=>held',ctx)
for(const rate of [9600,12000,24000,48000]){
 const pending=[[0,21,0],[15,0],[40,18],[75,0]]
 const size=rate/40,events=[]
 for(let i=0;i<4;i++){
  for(const [offset,key] of ctx.contactBlock(pending,130+i*25,rate,size))
   events.push([offset+i*size,key])
 }
 assert.deepEqual(events,[[0,21],[rate*.015,0],[rate*.04,18],[rate*.075,0]])
 assert.equal(pending.length,0)
}
for(const k of ['solve','pitch','gated'])ctx.net[k]=()=>{throw Error('unexpected legacy '+k)}
function blocks(n){
 const end=sounds.length+n
 while(sounds.length<end){assert(tasks.length,el('liveStat').textContent);tasks.shift()()}
 const d=messages.at(-1)
 assert.equal(d.trace.length,480)
 assert([d.hc,d.ce,d.v9,d.v8,d.clk,d.state].every(Number.isFinite))
 for(let j=0;j<480;j++)assert.equal(sounds.at(-1)[j%2][j>>1],d.out[j])
 return d
}
const e={key:'g',target:el('stage')}
ctx.window.onkeydown(e)
assert(ctx.live.active());assert.equal(blocks(3).key,18)
ctx.window.onkeyup(e);assert.equal(blocks(3).key,0)
el('stop').onclick();assert(!ctx.live.active())
el('demo').onclick();blocks(21)
const keys=new Set(messages.slice(-21).map(d=>d.key))
assert(keys.has(25)&&keys.has(21))
el('stop').onclick();el('test').onclick()
assert.equal(blocks(2).key,16)
el('power').onclick();assert(!ctx.live.active());assert.equal(urls.size,0)
ctx.note(0);assert(!ctx.live.active())
el('power').onclick();ctx.net.open.add('G');ctx.note(0);assert(!ctx.live.active())
ctx.net.open.clear();el('play').onclick();assert.equal(blocks(2).key,0)
el('recordKeys').onclick();ctx.note(16);assert(!ctx.live.active());assert.equal(ctx.current(),16)
el('abortKeys').onclick()
const board=require('../KDD3786.json')
for(const r of board.feedback2A.branches)el('fb'+r.ref).value=r.ohm
el('ladderRatio').value=1
el('feedback2A').checked=el('candidate2A').checked=true
ctx.note(16)
assert.equal(blocks(3).reduced,1)
assert(Worker.plan.components.some(([fast,kind,a,b])=>fast&&kind===0&&a===3&&b===6))
const g=Worker.plan.taps[21]
el('ladderRatio').value=1.03
el('ladderRatio').change()
assert.equal(blocks(2).key,21)
assert(Worker.plan.taps[21]<g)
for(const cut of ['BJ3','BJ6','PLUCK']){
 ctx.net.open.clear();ctx.net.open.add(cut);ctx.live.rebuild()
 assert.equal(blocks(2).key,21)
 const p=Worker.plan
 const branches=p.components.filter(e=>!e[0]&&!e[1]&&e[2]===p.outer.indexOf('PLUCK')&&['T3','T6'].includes(p.outer[e[3]]))
 assert.equal(branches.length,2)
 for(const e of branches)assert.equal(e[5]===0,cut==='PLUCK'||cut==='BJ'+p.outer[e[3]].slice(1))
}
ctx.net.open.add('MELODY');ctx.live.rebuild()
assert.equal(blocks(2).key,21)
assert(Worker.plan.outer.includes('W1_OPEN'))
assert(Worker.plan.outer.includes('MELODY'))
ctx.net.open.clear();ctx.live.rebuild()
assert.equal(blocks(2).key,21)
assert(!Worker.plan.outer.includes('W1_OPEN'))
el('stop').onclick()
console.log('PASS keyboard, actual Worker voltages, 4017 demo, hold, power, cut, rhythm and recording')
