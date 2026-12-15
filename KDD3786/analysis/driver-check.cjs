const fs=require('node:fs'),assert=require('node:assert/strict')
const {circuitPlan}=require('../realtime/compile'),solve=require('../transient'),data=require('../KDD3786.json')
const {renderContacts,radiatedPressure}=require('../realtime/render')
const mod=new WebAssembly.Module(fs.readFileSync(__dirname+'/../realtime/mna.wasm'))
const results=[]
const rms=x=>Math.sqrt(x.reduce((t,v)=>t+v*v,0)/x.length)
const opt={tone:0,mode:1,style:5,W1:85,W2:85,W3:45,W4:0,W5:50}
for(const speaker of ['free','sealed','shared']){
 const raw=fs.readFileSync(__dirname+'/../spice/'+speaker+'.dat','utf8').trim().split(/\r?\n/)
 const header=raw.shift().trim().split(/\s+/)
 assert.deepEqual(header.slice(16),['v(emfsp2,lsp)','v(emfsp1,rsp)'])
 const ref=raw.slice(500,-1).map(r=>r.trim().split(/\s+/).map(Number))
 assert.equal(ref.length,17000)
 for(const rate of [48000,192000]){
  const plan=circuitPlan(data,{...opt,rate,speaker},solve),n=rate/1000
  const a=renderContacts(mod,plan,[[n,21]],35*n)
  const pressure=radiatedPressure(a.velocity,plan)
  assert(pressure.every(Number.isFinite)&&rms(pressure)>0)
  const report={speaker,rate,edges:a.edges,peak:a.peak}
  for(const [c,name] of ['left','right'].entries()){
   const bl=plan.speakers[c][4]
   const check=(v,j,scale)=>{
    const wasm=rms(v.subarray(2*n).filter((x,i)=>i%2===c))
    const ng=rms(ref.map(row=>row[j+c]))/scale
    const dB=20*Math.log10(wasm/ng)
    assert(Math.abs(dB)<(rate===48000?.2:.06),'driver RMS regression '+dB)
    return {wasm,ng,dB}
   }
   report[name]={volts:check(a.samples,11,1),velocity:check(a.velocity,16,bl)}
   console.log(speaker,rate,name,report[name].volts.dB,report[name].velocity.dB)
  }
  results.push(report)
 }
}
fs.writeFileSync(__dirname+'/driver-check.json',JSON.stringify({opt,results},null,2))
