const fs=require('fs'),{params}=require('./model.js')
global.params=params
const activeVoice=require('./active.js'),Rhythm=require('./rhythm.js'),beatData=require('./beats.js')
const wasm=Function(fs.readFileSync('../engine/core.js','utf8')+';return RetroModule')()
const {keys}=Function(fs.readFileSync('active-bank.js','utf8')+';return activeData')()
const rate=48000,sequence=[[18],[33],[12,24,28,31]],seconds=24+4*beatData.patterns.length
if(new Set(sequence[2].map(k=>params(k,0).g)).size!==4)throw Error('chord')
const wav=Buffer.alloc(44+seconds*rate*2)
wav.write('RIFF');wav.writeUInt32LE(wav.length-8,4);wav.write('WAVEfmt ',8)
wav.writeUInt32LE(16,16);wav.writeUInt16LE(1,20);wav.writeUInt16LE(1,22)
wav.writeUInt32LE(rate,24);wav.writeUInt32LE(rate*2,28)
wav.writeUInt16LE(2,32);wav.writeUInt16LE(16,34);wav.write('data',36);wav.writeUInt32LE(wav.length-44,40)
let off=44
function push(x){
 if(!Number.isFinite(x)||Math.abs(x)>32767)throw Error('clip')
 wav.writeInt16LE(Math.round(x),off);off+=2
}
for(let m=0;m<4;m++)for(const direct of [false,true])for(const notes of sequence){
 const voices=notes.map(k=>activeVoice(wasm,rate,k,m,[],keys[k],direct))
 for(let i=0;i<rate;i++){
  let x=0
  for(const v of voices)x+=v(1)
  push(13000*Math.max(0,Math.min(1,i/120,(rate*.86-i)/1500))*x/Math.sqrt(notes.length))
 }
}
const beat=new Rhythm(beatData),tests=[]
for(const [idx,p] of beatData.patterns.entries()){
 beat.select(idx);beat.setRunning(true)
 for(let i=0;i<4*rate;i++)push(10500*beat.tick()*Math.min(1,(4*rate-i)/960))
 for(const [w,hz] of beatData.hz){
  beat.speed(w);beat.setRunning(true)
  const times=[];let prev=-1,peak=0
  for(let i=0;i<8*rate;i++){
   const x=beat.tick()
   if(beat.index!==prev){prev=beat.index;times.push(i)}
   peak=Math.max(peak,Math.abs(x))
  }
  const actual=(times.length-1)*rate/(times.at(-1)-times[0])
  if(!(Math.abs(actual/hz-1)<.001&&peak>.2))throw Error('tempo')
  tests.push({idx,w,hz,actual,peak})
 }
}
fs.writeFileSync('tempo-rt.json',JSON.stringify(tests,null,2))
fs.writeFileSync('JDQ49A-AB.wav',wav)
