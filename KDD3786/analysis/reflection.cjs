const fs=require('node:fs'),assert=require('node:assert/strict'),path=require('node:path')
const {microphonePair}=require('../realtime/render')
const rate=48000
const cfg={span:.5412,width:.18,offset:0,distance:.6,sourceHeight:.1,micHeight:.45,reflection:.7}
for(const sr of [8000,48000,192000]){
 const pulse=new Float64Array(16);pulse[0]=1
 const {samples,paths}=microphonePair(pulse,sr,cfg)
 assert.equal(paths.length,8)
 for(const mic of [0,1]){
  const p=paths.filter(q=>!q.driver&&q.mic===mic)
  assert(p[1].delay>p[0].delay)
  const x=cfg.span/2+(mic-.5)*cfg.width
  const r0=Math.sqrt(x*x+.6**2+.35**2),r1=Math.sqrt(x*x+.6**2+.55**2)
  let sum=0,moment=0
  for(let i=mic;i<samples.length;i+=2){sum+=samples[i];moment+=(i-mic)*.5*samples[i]}
  assert(Math.abs(sum-1/r0-.7/r1)<1e-10&&Math.abs(moment-1.7*sr/343)<1e-8)
 }
 const y=microphonePair(pulse,sr,{...cfg,sourceHeight:0}).samples
 const z=microphonePair(pulse,sr,{...cfg,sourceHeight:0,reflection:0}).samples
 assert(y.every((v,i)=>Math.abs(v-1.7*z[i])<1e-12))
 assert.throws(()=>microphonePair(pulse,sr,{...cfg,reflection:1.2}))
}
if(process.argv[2]){
 const src=fs.readFileSync(__dirname+'/photo-shared-pressure.wav')
 assert.equal(src.readUInt32LE(24),rate)
 const scale=require('./photo-shared-contacts.json').results.shared.scales.pressure
 const input=Float64Array.from(new Int16Array(src.buffer,src.byteOffset+44,(src.length-44)/2),v=>v*scale/32767)
 const cases=[]
 for(const distance of [.3,.6,1])for(const offset of [-.25,0,.25])for(const micHeight of [.1,.35,.7])for(const reflection of [0,.7]){
  const opts={...cfg,distance,offset,micHeight,reflection}
  const {samples,paths}=microphonePair(input,rate,opts)
  const out=Float32Array.from({length:input.length/2},(_,i)=>(samples[2*i]+samples[2*i+1])/2)
  fs.writeFileSync(path.join(process.argv[2],cases.length+'.bin'),Buffer.from(out.buffer))
  cases.push({opts,paths})
 }
 console.log(JSON.stringify(cases))
}
