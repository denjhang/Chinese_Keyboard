const fs=require('fs')
const {params}=require('./model.js')
global.params=params
const activeVoice=require('./active.js')
const wasm=Function(fs.readFileSync('../engine/core.js','utf8')+';return RetroModule')()
const data=Function(fs.readFileSync(process.argv[2]||'active-bank.js','utf8')+';return activeData')()
const start=performance.now(), n=24000
const raw=new Float32Array(data.keys.length*4*n)
for(const [index,item] of data.keys.entries()){
 for(let m=0;m<4;m++){
  const render=activeVoice(wasm,48000,item.key,m,[],item)
  for(let i=0;i<n;i++)raw[(index*4+m)*n+i]=render(1)
 }
}
const seconds=(performance.now()-start)/1000
const chord=[48,46,44,42,11].map(k=>data.keys.find(x=>x.key===k))
let chordSeconds=null
if(chord.every(Boolean)){
 const voices=chord.map(x=>activeVoice(wasm,48000,x.key,0,[],x))
 const t=performance.now()
 let energy=0
 for(let i=0;i<96000;i++){
  let s=0
  for(const v of voices)s+=v(1)
  energy+=s*s
 }
 chordSeconds=(performance.now()-t)/1000
 if(!Number.isFinite(energy)||energy<=0)throw Error('silent chord')
}
fs.writeFileSync('active/rt.bin',Buffer.from(raw.buffer))
fs.writeFileSync('active/perf.json',JSON.stringify({seconds,audioSeconds:raw.length/48000,chordSeconds}))
