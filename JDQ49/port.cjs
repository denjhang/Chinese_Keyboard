// Compare every original sample using the measured initial capacitor voltage.
const fs=require('fs'),RetroVoice=require('../engine/runtime.js')
const wasm=Function(fs.readFileSync('../engine/core.js','utf8')+';return RetroModule')()
const values=new Float64Array(Uint8Array.from(fs.readFileSync('active/input.bin')).buffer)
const n=8192
const result=new Float64Array(values.length/(n+2)*n)
for(let i=0,j=0;i<values.length;){
 const hz=values[i++],initial=values[i++]
 const e=new RetroVoice(wasm,{nodes:2,parts:[['V',0,-1,0],['C',0,1,.0022],['R',1,-1,8]]},1024*hz).e
 for(let k=0;k<n;k++){
  e.setSource(0,values[i++]-initial)
  result[j++]=e.advance(1)
 }
}
fs.writeFileSync('active/output.bin',Buffer.from(result.buffer))
