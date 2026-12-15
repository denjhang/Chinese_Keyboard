const fs=require('node:fs'),assert=require('node:assert/strict')
const {microphonePair,encodeStereo}=require('../realtime/render')
const cfg={span:.5412,width:.18,distance:.6,offset:0}
const impulses=new Float64Array(1024);impulses[0]=1
for(const fs of [48000,192000]){
 const {samples,paths}=microphonePair(impulses,fs,cfg)
 for(const p of paths.filter(p=>!p.driver)){
  let sum=0,first=0
  for(let i=0;i<samples.length/2;i++){
   sum+=samples[i*2+p.mic];first+=i*samples[i*2+p.mic]
  }
  assert(Math.abs(sum*p.r-1)<1e-12&&Math.abs(first/sum-p.delay)<1e-9)
 }
 assert.equal(paths[0].r,paths[3].r)
 assert.equal(paths[1].r,paths[2].r)
 const mono=microphonePair(impulses,fs,{...cfg,width:0}).samples
 assert(mono.every((v,i)=>v===mono[i^1]))
}
const src=fs.readFileSync(__dirname+'/photo-sealed-pressure.wav')
const scale=require('./photo-contacts.json').results.sealed.scales.pressure
assert.equal(src.readUInt32LE(24),48000)
assert.equal(src.readUInt16LE(22),2)
const pcm=Float64Array.from(new Int16Array(src.buffer,src.byteOffset+44,(src.length-44)/2),v=>v*scale/32767)
const {samples,paths}=microphonePair(pcm,48000,cfg)
const wav=encodeStereo(samples,48000)
fs.writeFileSync(__dirname+'/mic-pair.wav',Buffer.from(wav.output))
fs.writeFileSync(__dirname+'/mic-pair.json',JSON.stringify({cfg,paths,scale:wav.scale},null,2))
console.log('PASS',paths)
