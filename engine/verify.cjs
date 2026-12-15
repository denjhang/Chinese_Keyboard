const fs=require('fs'),assert=require('assert/strict'),path=require('path')
process.chdir(__dirname)
const mod=new WebAssembly.Module(fs.readFileSync('core.wasm')),Voice=require('./runtime')
const S=require('../SDQ-1/circuit'),config=require('../SDQ-1/realtime')
const rows=fs.readFileSync('../SDQ-1/spice-check.csv','utf8').trim().split(/\r?\n/).slice(1)
const params=require('../SDQ-1/spice-params.json')
assert.equal(rows.length,58)
assert.equal(new Set(rows.map(row=>row.split(',').slice(0,2).join())).size,58)
const start=performance.now()
const report=['key,tap,spiceHz,wasmHz,cents,spiceV,wasmV']
let max=0,maxVoltage=0
for(const row of rows){
 const [key,tap,,ref,vrms]=row.split(',')
 const v=new Voice(mod,config(params,key-1,tap==='a',.4,S),48000)
 const a=v.fill(new Float32Array(24000)),edges=[]
 let sq=0,sum=0
 for(let i=4800;i<a.length;i++){
   if(a[i-1]<=0&&a[i]>0)edges.push(i)
   sq+=a[i]*a[i];sum+=a[i]
 }
 const hz=48000*(edges.length-1)/(edges.at(-1)-edges[0])
 const rms=Math.sqrt(sq/19200-(sum/19200)**2),diff=1200*Math.log2(hz/ref)
 assert.ok(rms>0&&isFinite(hz))
 max=Math.max(max,Math.abs(diff))
 maxVoltage=Math.max(maxVoltage,Math.abs(rms/vrms-1))
 report.push([key,tap,ref,hz.toFixed(3),diff.toFixed(2),vrms,rms.toFixed(5)].join(','))
}
const elapsed=performance.now()-start
const vib=new Voice(mod,config(params,5,false,.4,S),48000)
const block=new Float32Array(24),rising=[]
let prev=0
for(let frame=0;frame<96000;frame+=block.length){
 vib.fill(block)
 const on=vib.e.timerState(0)
 if(on&&!prev&&frame>12000)rising.push(frame)
 prev=on
}
const lfoHz=(rising.length-1)*48000/(rising.at(-1)-rising[0])
console.log('WASM LFO Hz',lfoHz)
assert.ok(Math.abs(lfoHz-5.1)<.15)
console.log('58 paths, 29 audio seconds in ms',elapsed,'max cents',max,'max RMS deviation',maxVoltage,report.slice(11,13))
fs.writeFileSync('../SDQ-1/wasm-check.csv',report.join('\n')+'\n')
// Test the actual KDD3786 T1-to-PICK organ selection with bright capacitor open.
const CAD=Function(fs.readFileSync('../KDD3786/circuit.js','utf8')+';return CAD')()
const val=id=>parseFloat(CAD.parts[id].value)*(id==='C23'?1e-9:1000)
const kdd=new Voice(mod,{nodes:5,parts:[['V',0,-1,1],['V',1,-1,0],['R',0,2,val('R22')],['R',1,2,val('R23')],['R',2,3,val('R32')],['R',3,4,val('R33')],['C',3,-1,val('C23')],['R',4,-1,val('W1')]]},48000)
const first=kdd.e.advance(4)
let dc
for(let j=0;j<4000;j++)dc=kdd.e.advance(4)
const eq=val('R22')*val('R23')/(val('R22')+val('R23'))
const expected=eq/val('R22')*val('W1')/(eq+val('R32')+val('R33')+val('W1'))
assert.ok(Math.abs(expected-dc)<1e-9&&first<dc&&first>0)
console.log('KDD3786 LP transient & DC',first,dc)
assert.ok(max<=10&&maxVoltage<=.05&&elapsed<29000)
fs.writeFileSync('../SDQ-1/wasm-report.json',JSON.stringify({paths:58,maxCents:max,maxRelativeRMS:maxVoltage,lfoHz,renderSeconds:elapsed/1000,audioSeconds:29,kddDC:dc},null,2))

