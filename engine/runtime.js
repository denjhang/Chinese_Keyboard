// One isolated linear system per voice. Node -1 denotes the voltage reference.
class RetroVoice{
 constructor(module,config,rate){
   const {nodes,os=1,parts,timers=[],dividers=[],route,output}=config
   const e=this.e=new WebAssembly.Instance(module,{}).exports
   if(!Number.isInteger(nodes)||nodes<1||nodes+parts.filter(p=>p[0]==='V').length>20||
     parts.filter(p=>p[0]==='C').length>24||timers.length>4||dividers.length>8||
     !Number.isInteger(os)||os<1||os>16||!Number.isFinite(rate)||rate<1)throw Error('Invalid circuit dimensions')
   e.reset(nodes,rate,os)
   for(const [kind,a,b,value] of parts){
     if(![a,b].every(x=>Number.isInteger(x)&&x>=-1&&x<nodes)||!Number.isFinite(value)||kind!=='V'&&value<=0)throw Error('Invalid branch')
     e[({R:'resistor',C:'capacitor',V:'voltage'})[kind]](a,b,value)
   }
   if(!e.factor())throw Error('Floating or singular circuit')
   timers.forEach((args,i)=>e.timer(i,...args))
   dividers.forEach((args,i)=>e.divider(i,...args))
   if(route){
     if(route[1]>=dividers.length||route[0]>=parts.filter(x=>x[0]==='V').length||output[0]>=nodes)throw Error('Invalid routing')
     e.route(...route);e.output(...output)
     this.buffer=new Float32Array(e.memory.buffer,e.render(0),512)
   }
 }
 fill(out){
   for(let i=0;i<out.length;i+=512){
     const n=Math.min(out.length-i,512)
     this.e.render(n)
     out.set(this.buffer.subarray(0,n),i)
   }
   return out
 }
}
if(typeof module!=='undefined')module.exports=RetroVoice

