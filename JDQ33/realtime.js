// Calibrated phase model for the oscillator, binary dividers and loaded output.
const realtime33=(()=>{
 const core=new WebAssembly.Instance(voiceModule).exports
 const {anchors,coeff,div,ladder}=params33
 const table=new Float32Array(core.memory.buffer,core.table(),512)
 const read=new Float32Array(core.memory.buffer,core.samples(),192000)
 function render(key,tone,rate,seconds,options={}){
   const {reference=false,trim=8700,open=false,bass=false}=options
   const fit=bass?bass33.fit:params33.fit,bank=bass?bass33.bank:ngBank
   const n=Math.round(rate*seconds)
   if(n>read.length||n<0)throw RangeError('duration')
   const resistance=ladder.slice(0,32-key).reduce((a,b)=>a+b,trim-8700)/1000
   let frequency=core.pitch(resistance,...coeff,bass?8:div[tone])
   if(!n)return {frequency:reference?bank[5*(key-1)+tone][0]:frequency}
   if(open)return {frequency:0,sound:new Float32Array(n)}
   if(reference){
     const [hz,wave]=bank[5*(key-1)+tone]
     const sound=new Float32Array(n)
     for(let i=0;i<n;i++){
       const phase=(i*hz/rate%1)*256,k=Math.floor(phase)
       sound[i]=wave[k]+(wave[(k+1)%256]-wave[k])*(phase-k)
     }
     return {frequency:hz,sound}
   }
   let hi=Math.max(1,anchors.findIndex(k=>k>=key)),lo=hi-1
   const t=(key-anchors[lo])/(anchors[hi]-anchors[lo])
   const a=fit[5*lo+tone][2],b=fit[5*hi+tone][2]
   table.set(a);table.set(b,256)
   let a2=0,b2=0,ab=0
   for(let i=0;i<256;i++){
      a2+=a[i]**2;b2+=b[i]**2;ab+=((1-t)*a[i]+t*b[i])**2
   }
   core.synth(n,frequency/rate,t,((1-t)*Math.sqrt(a2)+t*Math.sqrt(b2))/Math.sqrt(ab))
   return {frequency,sound:read.slice(0,n)}
 }
 render.lfo=(rate,seconds)=>{
   const n=Math.round(rate*seconds)
   if(n>read.length)throw RangeError('duration')
   core.lfo(n,rate,56000,1e-6)
   return read.slice(0,n)
 }
 return render
})()
if(typeof module!=='undefined')module.exports=realtime33
