// Two fundamental cycles preserve the final suboctave divider.
function activeVoice(module,rate,k,m,trim,record,playback=false){
 const signal=record.signals[m],table=signal[playback?1:0]
 const transient=new Int16Array(Uint8Array.from(atob(signal[playback?3:2]),c=>c.charCodeAt(0)).buffer)
 const offset=playback?0:signal[4]
 const p=params(k,m,playback?[]:trim)
 const hz=playback?record.hz[2]:record.hz[2]*p.f/params(k,m).f
 const oversample=playback?1:4
 const step=hz*table.length/(2*rate*oversample)
 const load=playback?null:new RetroVoice(module,{nodes:2,os:oversample,
   parts:[['V',0,-1,0],['C',0,1,.0022],['R',1,-1,8]]},rate).e
 let pos=0,first=true,fade=0
 const fadeStep=1/(.022*rate*oversample)
 // Repeat the last two early cycles during the transition. Both loops
 // are aligned by the same per-key phase shift across all timbres.
 const earlyStart=transient.length-table.length
 const correction=transient.at(-1)-transient[earlyStart]
 return speed=>{
  let v=0
  for(let j=0;j<oversample;j++){
   const i=Math.floor(pos)
   const a=first?transient[i]/16000:table[i]+offset
   const b=first&&i+1<transient.length?transient[i+1]/16000:table[(i+1)%table.length]+offset
   let input=a+(b-a)*(pos-i)
   if(!first&&fade<1){
    const x=transient[earlyStart+i]
    const y=i+1===table.length?transient.at(-1):transient[earlyStart+i+1]
    const early=(x+(y-x)*(pos-i)+correction*(1-pos/table.length))/16000
    input=early+(input-early)*fade*fade*(3-2*fade)
    fade+=fadeStep
   }
   if(load){load.setSource(0,input);v+=load.advance(1)}
   else v+=input
   pos+=step*speed
   if(pos>=(first?transient.length:table.length)){
    pos-=first?transient.length:table.length
    first=false
   }
  }
  return v/oversample
 }
}
if(typeof module!=='undefined')module.exports=activeVoice
