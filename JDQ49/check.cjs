const fs=require('fs'),{voice,deck,banks}=require('./model.js')
const mod=Function(fs.readFileSync('../engine/core.js','utf8')+';return RetroModule')()
require('assert').deepStrictEqual(banks.flat().sort((a,b)=>a-b),Array.from({length:49},(_,i)=>i))
const start=performance.now(),out=new Float32Array(196*9600)
for(let k=0;k<49;k++){
 fs.writeFileSync('traces/'+k+'.cir',deck(k))
 for(let m=0;m<4;m++){
  const v=voice(mod,48000,k,m)
  for(let i=0;i<9600;i++)out[(4*k+m)*9600+i]=v(1)
 }
}
fs.writeFileSync('rt.bin',Buffer.from(out.buffer))
console.log('39.2s rendered in',performance.now()-start,'ms')
