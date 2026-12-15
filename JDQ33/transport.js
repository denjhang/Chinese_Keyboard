// Events are timed against the audio clock. The UI only paints the lamps.
function pattern33(index,meter,mode,metronome=false){
 const pos=index%meter,strong=pos===0
 return {pos,strong,kind:metronome?0:mode+(strong?0:1),gain:metronome&&!strong?.42:1}
}
function clip33(kind,key){
 const index=kind===0?0:1+(kind-1)*32+key
 const [scale,bytes]=beatClips[index]
 const pcm=new Int16Array(Uint8Array.from(atob(bytes),x=>x.charCodeAt(0)).buffer)
 return Float32Array.from(pcm,(x,j)=>x*scale*Math.min(1,(pcm.length-j)/144))
}
if(typeof module!=='undefined')module.exports={pattern33,clip33}
else{
 const cache=new Map(),playing=new Set()
 let next=0,epoch=performance.now(),ledStep=-1,bar=0
 const voiceNames=['鼓','低八度拨弦','拨弦']
 const mark=(n)=>{
   if(!on){lamps.replaceChildren();beatText.textContent='关机';return}
   const event=pattern33(n,+meter.value,styleMode.selectedIndex,metronome.checked)
   if(lamps.children.length!==+meter.value){
     lamps.replaceChildren(...Array.from({length:+meter.value},()=>document.createElement('i')))
   }
   Array.from(lamps.children).forEach((el,i)=>el.className=i===event.pos?'lit':'')
   beatText.textContent=(event.strong?'强':'弱')+' '+(event.pos+1)+' / '+meter.value+' · '+(timer?voiceNames[event.kind]:'灯示')
 }
 function paint(){
   if(!on)return
   const step=timer?Math.max(0,Math.floor((ctx.currentTime-bar)*bpm.value/60)):Math.floor((performance.now()-epoch)*bpm.value/60000)
   if(ledStep!==step){ledStep=step;mark(step)}
 }
 function schedule(){
   if(!timer||!on)return
   const period=60/bpm.value,now=ctx.currentTime
   if(next<now-.04){
     beat=Math.ceil((now-bar)/period)
     next=bar+beat*period
   }
   while(next<=now+.09){
     const e=pattern33(beat,+meter.value,styleMode.selectedIndex,metronome.checked)
     const key=current>=0?current:last
     const id=e.kind*32+(e.kind?key:0)
     if(!cache.has(id)){
       const samples=clip33(e.kind,key)
       const b=ctx.createBuffer(1,samples.length,48000)
       b.copyToChannel(samples,0);cache.set(id,b)
     }
     const node=ctx.createBufferSource(),amp=ctx.createGain()
     node.buffer=cache.get(id)
     if(e.kind!==0&&!engine.selectedIndex){
       node.playbackRate.value=realtime33(key+1,3,48000,0,{trim:+tuning.value}).frequency/ngBank[5*key+3][0]
     }
     amp.gain.value=e.gain*(level.value/100)*6
     node.connect(amp).connect(out)
     node.onended=()=>{playing.delete(node);amp.disconnect()}
     playing.add(node)
     node.start(next)
     next=bar+(++beat)*period
   }
 }
 function stop(){
   clearInterval(timer);timer=null
   for(const n of playing)n.stop()
   playing.clear();epoch=performance.now();ledStep=-1;beat=0
   acc.classList.remove('active');acc.textContent='启动节拍'
   paint()
 }
 function start(){
   if(!on)return
   init();bar=next=ctx.currentTime+.025;beat=0;ledStep=-1
   timer=setInterval(schedule,25)
   acc.classList.add('active');acc.textContent='停止节拍'
   schedule();paint()
 }
 function resetPattern(){
   if(timer){stop();start()}else{ledStep=-1;epoch=performance.now();paint()}
 }
 acc.onclick=()=>timer?stop():start()
 meter.onchange=metronome.onchange=resetPattern
 styleMode.onchange=()=>{metronome.checked=false;resetPattern()}
 bpm.oninput=()=>{speed.value=bpm.value}
 bpm.onchange=resetPattern
 level.oninput=()=>{strength.value=level.value+'%';if(+level.value===0)for(const n of playing)n.stop()}
 setInterval(paint,35);paint()
 window.beatTransport={stop,start,resetPattern,mark}
}
