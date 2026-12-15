// Each timbre plays B2, A4 and a five-bank chord, first WASM, then ngspice.
const fs=require('fs'),{params,banks}=require('./model.js')
global.params=params
const activeVoice=require('./active.js')
const wasm=Function(fs.readFileSync('../engine/core.js','utf8')+';return RetroModule')()
const {keys}=Function(fs.readFileSync('active-bank.js','utf8')+';return activeData')()
const rate=48000, sequence=[[11],[33],[0,12,16,19,24]]
if(new Set(sequence[2].map(k=>banks.findIndex(a=>a.includes(k)))).size!==5)throw Error('chord')
const wav=Buffer.alloc(44+4*2*3*rate*2)
wav.write('RIFF');wav.writeUInt32LE(wav.length-8,4);wav.write('WAVEfmt ',8)
wav.writeUInt32LE(16,16);wav.writeUInt16LE(1,20);wav.writeUInt16LE(1,22)
wav.writeUInt32LE(rate,24);wav.writeUInt32LE(rate*2,28)
wav.writeUInt16LE(2,32);wav.writeUInt16LE(16,34);wav.write('data',36);wav.writeUInt32LE(wav.length-44,40)
let off=44
for(let m=0;m<4;m++)for(const direct of [false,true])for(const notes of sequence){
 const voices=notes.map(k=>activeVoice(wasm,rate,k,m,[],keys[k],direct))
 for(let i=0;i<rate;i++){
  let x=0
  for(const v of voices)x+=v(1)
  const gain=Math.max(0,Math.min(1,i/120,(rate*.86-i)/1500))
  const sample=Math.round(13500*gain*x/Math.sqrt(notes.length))
  if(!Number.isFinite(sample)||Math.abs(sample)>32767)throw Error('clip')
  wav.writeInt16LE(sample,off);off+=2
 }
}
fs.writeFileSync('JDQ49-AB.wav',wav)
