class Rhythm{
 constructor(data){
  this.data=data
  this.samples=data.samples.map(a=>new Int16Array(Uint8Array.from(atob(a),x=>x.charCodeAt(0)).buffer))
  this.speed(.5);this.select(0);this.setRunning(false)
 }
 speed(w){
  const a=this.data.hz
  const i=Math.max(1,a.findIndex(p=>p[0]>=w))
  const [x,f]=a[i-1],[y,g]=a[i]
  this.hz=1/((y-w)/(y-x)/f+(w-x)/(y-x)/g)
 }
 select(i){
  this.mask=this.data.patterns[i].mask
  this.setRunning(this.running)
 }
 setRunning(run){
  this.running=run;this.index=-1;this.phase=1;this.hits=[]
 }
 tick(){
  if(!this.running)return 0
  if(this.phase>=1){
   this.phase-=1
   this.index=(this.index+1)%this.mask.length
   const mask=this.mask[this.index]
   for(let j=0;j<2;j++)if(mask&(1<<j))this.hits.push({a:this.samples[j],i:0})
  }
  this.phase+=this.hz/48000
  let y=0
  for(let j=this.hits.length-1;j>=0;j--){
   const hit=this.hits[j]
   y+=hit.a[hit.i++]/30000
   if(hit.i===hit.a.length)this.hits.splice(j,1)
  }
  return y
 }
}
if(typeof module!=='undefined')module.exports=Rhythm
