// FIR from measured magnitude points. Samples never come from the reference WAV.
function impulse(ctx){
 const ir=ctx.createBuffer(1,1024,ctx.sampleRate),data=ir.getChannelData(0)
 let j=1
 for(let k=0;k<=512;k++){
   const f=k*ctx.sampleRate/1024
   while(j<response.length-1&&response[j][0]<f)j++
   const [a,x]=response[j-1],[b,y]=response[j]
   const mag=10**((x+(y-x)*(f-a)/(b-a))/20)*(k===0||k===512?1:2)/1024
   for(let i=0;i<1024;i++)data[i]+=mag*Math.cos(2*Math.PI*k*(i-512)/1024)
 }
 for(let i=0;i<1024;i++)data[i]*=.5-.5*Math.cos(2*Math.PI*i/1023)
 return ir
}
class Voice{
 constructor(model,rate){this.model=model;this.rate=rate}
 set(args){
   if(args?.wasm){
     this.module??=new WebAssembly.Module(args.wasm)
     this.buffer=null;this.engine=new RetroVoice(this.module,args.board,this.rate);return
   }
   this.buffer=args?.pcm
   if(this.buffer){this.engine=null;this.cursor=0;this.gain=args.gain;return}
   if(!args){this.engine=null;return}
   const [params,key,flute,volume,cuts]=args
   const old=this.engine
   const next=new this.model.Engine(params,key,flute,volume,this.rate,cuts)
   if(old?.first){
     next.t=old.t;next.next=Math.min(old.next,old.t+1/next.model.hz)
     next.v5=old.v5;next.vc=old.vc
     next.first.state=old.first.state;next.second.state=old.second.state
   }
   this.engine=next
 }
 fill(out){
   if(this.buffer){
     for(let j=0;j<out.length;j++){
       out[j]=this.buffer[this.cursor]*this.gain
       if(++this.cursor===this.buffer.length)this.cursor=0
     }
   }else if(this.engine)this.engine.fill(out)
   else out.fill(0)
 }
}
async function buildPlayer(ctx,meter){
 const wet=ctx.createGain(),dry=ctx.createGain(),speaker=ctx.createConvolver()
 speaker.normalize=false;speaker.buffer=impulse(ctx)
 const dc=ctx.createBiquadFilter()
 dc.type='highpass';dc.frequency.value=30
 dc.connect(dry).connect(meter);dc.connect(speaker).connect(wet).connect(meter)
 meter.connect(ctx.destination)
 let send
 try{
   const source=buildSDQ.toString()+'\n'+RetroVoice.toString()+'\n'+Voice.toString()+
   '\nclass Board extends AudioWorkletProcessor{constructor(){super();this.v=new Voice(buildSDQ(),sampleRate);this.port.onmessage=e=>this.v.set(e.data)}process(i,o){this.v.fill(o[0][0]);return true}}registerProcessor("sdq",Board)'

   await ctx.audioWorklet.addModule('data:text/javascript;charset=utf-8,'+encodeURIComponent(source))
   const node=new AudioWorkletNode(ctx,'sdq',{numberOfInputs:0,outputChannelCount:[1]})
   node.connect(dc);send=args=>node.port.postMessage(args)
 }catch(err){
   console.warn('Local playback fallback',err)
   const v=new Voice(SDQ,ctx.sampleRate),node=ctx.createScriptProcessor(1024,0,1)
   node.onaudioprocess=e=>v.fill(e.outputBuffer.getChannelData(0))
   node.connect(dc);send=args=>v.set(args)
 }
 return (args,filtered)=>{
   wet.gain.setTargetAtTime(filtered?.29:0,ctx.currentTime,.004)
   dry.gain.setTargetAtTime(filtered?0:.115,ctx.currentTime,.004)
   send(args)
 }
}

