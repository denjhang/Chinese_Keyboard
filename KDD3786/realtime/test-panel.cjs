// Execute the same serialized worker code and contact callbacks as the page.
const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict')
const read=f=>fs.readFileSync(__dirname+'/'+f,'utf8')
const registry={},urls=new Map(),ticks=[],el=id=>registry[id]??={value:0,id,disabled:false,addEventListener(e,f){this[e]=f},pause(){},getContext(){return{fillRect(){},fillText(){}}}}
let now=100
class MockWorker{
 constructor(id){this.source=urls.get(id)}
 terminate(){}
 postMessage(d){
  ticks.push(d.events)
  const worker={postMessage:result=>this.onmessage({data:result})}
  vm.runInNewContext(this.source,worker)
  worker.onmessage({data:d})
 }
}
const source=read('../circuit.js')+';'+read('../transient.js')+';'+read('wasm.js')+read('compile.js')+';'+read('render.js')+';'+read('panel.js')+';this.ctrl=contacts;this.data=CAD'
const context={structuredClone,document:{createElement:()=>({}),querySelector:()=>({append(){}})},$:el,
 val:id=>({main:85,acc:85,tempo:117.5,mand:0,volts:9})[id],
 idx:id=>({tone:0,styleSel:5,mode:1})[id],circuit:{open:new Set()},powered:true,
 performance:{now:()=>now},held:-1,stopAll(){},clearTimeout,setTimeout,atob,Worker:MockWorker,
 URL:{createObjectURL:blob=>{let id='blob:'+Math.random();urls.set(id,blob.body);return id},revokeObjectURL:id=>urls.delete(id)},
 Blob:class{constructor(items){this.body=items[0]}}}
vm.runInNewContext(source,context)
el('recordKeys').onclick()
const move=(t,key)=>{now+=t;assert(context.ctrl.change(key))}
move(0,21);move(25,15);move(25,0)
el('recordKeys').onclick()
assert.equal(JSON.stringify(ticks[0]),'[[0,21],[1200,15],[2400,0]]')
const wave=()=>Buffer.from(urls.get(el('takeWav').href))
assert.equal(wave().length,44+7200*4)
const first=wave()
el('supplyB').checked=true
el('renderKeys').onclick()
assert(!first.equals(wave()))
assert.equal(context.data.parts.Q91.nets[0],'V8')
el('supplyB').checked=false
el('renderKeys').onclick()
assert(first.equals(wave()))
context.data.parts.R22.params.ohm*=2
el('renderKeys').onclick()
assert(!first.equals(wave()))
const resistive=wave()
el('driverMode').value='free'
for(const [k,v] of Object.entries({Span:54.12,Width:18,Offset:0,Distance:60,SourceHeight:10,MicHeight:10,Reflection:0}))el('pair'+k).value=v
el('renderKeys').onclick()
assert(!el('coneTake').hidden&&!resistive.equals(wave()))
const pair=()=>Buffer.from(urls.get(el('pairWav').href))
const direct=pair(),before=ticks.length
el('pairReflection').value=.7;el('pairApply').onclick()
assert(!pair().equals(direct)&&ticks.length===before)
assert.equal(el('pairInfo').textContent.match(/反射/g).length,4)
el('pairReflection').value=0;el('pairApply').onclick()
assert(pair().equals(direct))
el('pairTrial').onclick()
const comparison=require('../analysis/reflection.json')
const position=comparison.cases[comparison.image.index].opts
for(const [id,x] of Object.entries(position)){
 const name=id[0].toUpperCase()+id.slice(1)
 assert(Math.abs(Number(el('pair'+name).value)-(id==='reflection'?x:x*100))<1e-8)
}
assert(!pair().equals(direct)&&ticks.length===before)
for(const [k,v] of Object.entries({Span:54.12,Width:18,Offset:0,Distance:60,SourceHeight:10,MicHeight:10,Reflection:0}))el('pair'+k).value=v
assert(direct.length>wave().length)
el('pairOffset').value=25;el('pairApply').onclick()
assert(!pair().equals(direct)&&ticks.length===before)
el('pairDistance').value=0;el('pairApply').onclick()
assert(el('pairWav').hidden)
el('pairDistance').value=60
const pressure=()=>Buffer.from(urls.get(el('coneWav').href))
const free=pressure()
assert.equal(free.length,first.length)
el('driverMode').value='sealed'
el('renderKeys').onclick()
assert(!free.equals(pressure()))
const sealed=pressure()
el('driverMode').value='shared'
el('renderKeys').onclick()
assert(!sealed.equals(pressure())&&!el('pairWav').hidden)
assert.match(el('coneInfo').textContent,/共用密闭腔/)
el('driverMode').value='sealed'
context.data.parts.SP1.params.Vb*=2
el('renderKeys').onclick()
assert(!sealed.equals(pressure()))
const base=wave(),snapshot=JSON.stringify(context.data)
el('feedback2A').checked=true
for(const r of context.data.feedback2A.branches)el('fb'+r.ref).value=r.ohm
el('ladderRatio').value=1
el('renderKeys').onclick()
const alternate=wave()
assert(!base.equals(alternate))
el('ladderRatio').value=.5
el('renderKeys').onclick()
assert(!alternate.equals(wave()))
const half=wave()
el('ladderRatio').value=1
el('candidate2A').checked=true
el('renderKeys').onclick()
assert(!alternate.equals(wave())&&!half.equals(wave()))
assert.equal(JSON.stringify(context.data),snapshot)
const intact=wave()
context.circuit.open.add('PLUCK')
el('renderKeys').onclick()
assert(!intact.equals(wave()))
const noPluck=wave()
context.circuit.open.add('MELODY')
el('renderKeys').onclick()
assert(!noPluck.equals(wave()))
context.circuit.open.clear()
el('renderKeys').onclick()
assert(intact.equals(wave()))
el('capProbe').value='C91'
el('renderKeys').onclick()
assert(intact.equals(wave()))
assert.equal(el('capResult').hidden,false)
el('capSpan').value=2;el('capSpan').onchange()
el('capStart').value=12;el('capStart').oninput()
el('capExport').onclick()
const csv=()=>urls.get(el('capExport').href).split('\n')
assert.equal(csv().length,7201)
assert.equal(csv()[1].split(',').length,4)
context.data.parts.C91.params.F*=.5
el('renderKeys').onclick();el('capExport').onclick()
assert.match(el('capTitle').textContent,/上次/)
assert.equal(csv()[1].split(',').length,7)
assert(csv().slice(1).some(s=>s.split(',')[1]!==s.split(',')[4]))
el('capProbe').value='Q92.C'
el('renderKeys').onclick();el('capExport').onclick()
assert.match(el('capTitle').textContent,/Q92.C/)
assert.equal(csv()[1].split(',').length,4)
assert.match(el('capExport').download,/Q92.C-BF/)
context.data.parts.R22.params.ohm/=2
context.data.parts.SP1.params.Vb/=2
context.data.parts.C91.params.F*=2
el('feedback2A').checked=el('candidate2A').checked=false
el('driverMode').value='sealed'
el('capProbe').value='Q91.C'
const runAt=fs=>{
 el('solveRate').value=fs
 el('renderKeys').onclick();el('capExport').onclick()
 for(const b of [wave(),pressure()]){
  assert.equal(b.length,44+fs*.15*4)
  assert.equal(b.readUInt32LE(24),fs)
 }
 console.log(el('takeLevels').textContent,el('capTitle').textContent)
 return csv()
}
const low=runAt(48000),baseline=wave(),high=runAt(192000)
assert.equal(JSON.stringify(ticks.at(-1)),'[[0,21],[4800,15],[9600,0]]')
assert.match(el('capTitle').textContent,/192 kHz.*48 kHz/)
assert.match(el('takeLevels').textContent,/192 kHz.*48 kHz/)
assert.equal(high.length,28801)
assert.equal(+high.at(-1).split(',')[0],.15)
assert.deepEqual(high[1].split(',').slice(4),['','',''])
assert.deepEqual(high[4].split(',').slice(4),low[1].split(',').slice(1))
const back=runAt(48000)
assert(wave().equals(baseline))
assert.equal(JSON.stringify(ticks.at(-1)),JSON.stringify(ticks[0]))
assert.deepEqual(back[1].split(',').slice(1,4),['','',''])
assert.deepEqual(back[4].split(',').slice(1,4),low[1].split(',').slice(1))
el('transportIS').checked=true
const gate=runAt(48000)
assert(!wave().equals(baseline))
assert(gate.some((row,i)=>row.split(',')[1]!==back[i].split(',')[1]))
el('pulseRefine').checked=true
const refined=runAt(48000)
assert.match(el('takeLevels').textContent,/时间加权有效值 [0-9.]+ mA/)
assert(refined.some((line,i)=>line!==gate[i]))
el('pulseRefine').checked=false
el('edgeMode').checked=true
const split=runAt(48000)
assert(split.some((line,i)=>line!==gate[i]))
assert(!el('edgeExport').hidden)
const edges=Buffer.from(urls.get(el('edgeExport').href)).toString().trim().split('\n').slice(1)
assert(edges.length>10)
let prior=0
edges.forEach((line,i)=>{
 const [number,t,interval,state]=line.split(',').map(Number)
 assert(number===i+1&&state===((i+1)&15)&&t>=prior&&t<=.15)
 if(i)assert(Math.abs(interval-(t-prior)*1e6)<.00001)
 prior=t
})
el('edgeMode').checked=false
el('localNewton').checked=true
const limited=runAt(48000)
assert(el('edgeExport').hidden)
assert(limited.some((line,i)=>line!==gate[i]))
el('localNewton').checked=false
el('transportIS').checked=false
runAt(48000)
assert(wave().equals(baseline))
el('recordKeys').onclick();move(10,21);el('abortKeys').onclick()
assert(!context.ctrl.active())
el('recordKeys').onclick();move(10,21)
now+=25
context.idx=id=>({tone:2,styleSel:1,mode:0})[id]
el('tone').input();el('tone').change()
move(25,0);el('recordKeys').onclick()
const changed=wave()
assert.equal(ticks.at(-1).length,3)
assert.equal(ticks.at(-1)[1][0],1200)
assert(ticks.at(-1)[1][1].length>=6)
context.idx=id=>({tone:5,styleSel:2,mode:1})[id]
el('renderKeys').onclick()
assert(changed.equals(wave()))
el('solveRate').value=192000;el('renderKeys').onclick()
assert.equal(ticks.at(-1)[1][0],4800)
const oldStep=wave()
el('oscRate').value=6144000;el('renderKeys').onclick()
assert.equal(wave().length,oldStep.length)
assert(!wave().equals(oldStep))
el('oscRate').value=768000;el('renderKeys').onclick()
assert(wave().equals(oldStep))
console.log('PASS: keyboard events, serialized WASM worker, stereo export, R22 recompute and cancel')

el('solveRate').value=48000
el('capProbe').value='Q43.B'
el('q43EB').value=5
el('renderKeys').onclick();el('capExport').onclick()
assert.match(el('capExport').download,/Q43.B-BF.*Q43EB5V/)
const ebTrace=csv().join()
assert.equal(context.data.parts.Q43.params.BVEBO,0)
el('q43EB').value=0
el('renderKeys').onclick();el('capExport').onclick()
assert(!el('capExport').download.includes('Q43EB'))
assert(ebTrace!==csv().join())
console.log('PASS Q43 reverse branch, isolated control and CSV')
