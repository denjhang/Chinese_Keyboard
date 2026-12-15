// SDQ-1. SI units. Event-driven RC timing and piecewise semiconductor model.
function buildSDQ(){
 const base={
  r1:5100,r2:51000,r3:5100,r4:51000,r5:3300,r6:22000,r7:10000,r8:4700,r9:330,r10:750,
  r11:3900,r12:51000,r13:51000,r14:3900,r15:1000,
  r16:3900,r17:51000,r18:51000,r19:3900,r20:1000,r21:5600,r22:10000,r23:1000,
  rw1:5000,rw2:5000,w1:10000,
  c1:1.50e-6,c2:3.32e-6,c3:10e-9,c4:4.7e-9,c5:2.2e-6,c6:4700e-12,c7:510e-12,c8:510e-12,
  c9:1500e-12,c10:500e-12,c11:510e-12,c12:510e-12,c13:100e-6,
  d1:.65,d2:.65,d3:.65,d4:.65,supply:6,load:8,beta:105,beta10:100,beta11:75,
  vbe:.62,sat:.15,depth:1,contact:0
 }
 // 4 series diode drops with local small signal resistances at 3 mA.
 function rail(p){
   const ref=p.d1+p.d2+p.d3+p.d4,rd=4*.033/.003
   const g=.5/p.r1+.5/p.r3+.5/p.r5+.5/(p.r8+p.r9)
   const unloaded=p.supply/(1+p.r10*g)
   return Math.min(unloaded,(p.supply/p.r10+ref/rd-.003)/(1/p.r10+g+1/rd))
 }
 function astable(v,p,rA,rB,rcA,rcB,cA,cB){
   const ratio=(v-p.sat)/(v-p.vbe)
   let a=0,b=rB*cB
   for(let k=0;k<25;k++){
     const old=b
     a=rA*cA*Math.log1p(-ratio*Math.expm1(-b/(rcA*cA)))
     b=rB*cB*Math.log1p(-ratio*Math.expm1(-a/(rcB*cB)))
     if(Math.abs(old-b)<1e-13)break
   }
   return {a,b,hz:1/(a+b)}
 }
 function timing(p,chain,v=rail(p)){
   return astable(v,p,p.r6+p.rw1+chain+p.contact,p.r7+p.rw2,p.r5,p.r8,p.c3,p.c4)
 }
 // Video key 5 (C) has two plateaus near 273 and 277 Hz on the /4 tap.
 function infer(){
   const taps=[]
   for(let n=28;n>=0;n--){
     const target=4*275*2**((n-5)/12)
     let lo=-10000,hi=500000
     for(let j=0;j<48;j++){
       const r=(lo+hi)/2
       if(timing(base,r).hz>target)lo=r
       else hi=r
     }
     taps.push((lo+hi)/2)
   }
   return {...base,rw1:base.rw1+taps[0],ladder:taps.slice(1).map((x,i)=>Math.round(x-taps[i]))}
 }
 const defaults=infer()
 function create(){return {...defaults,ladder:defaults.ladder.slice()}}
 function solve(p,key,flute){
   const chain=p.ladder.slice(0,28-key).reduce((a,b)=>a+b,0)
   const v=rail(p),t=timing(p,chain,v)
   const lfo=astable(v,p,p.r2,p.r4+p.r9,p.r1,p.r3,p.c1,p.c2)
   return {...t,v,chain,lfo,freq:t.hz/(flute?2:4)}
 }
 // Each side of a bistable is a collector resistance and a parallel RC
 // to the opposite base. Resolve the bias at each state by Thevenin reduction.
 function latch(p,index){
   const first=index===0
   const rc=first?[p.r11,p.r14]:[p.r16,p.r19]
   const rb=first?[p.r12,p.r13]:[p.r17,p.r18]
   const cf=first?[p.c7,p.c8]:[p.c11,p.c12]
   const feed=first?p.r15:p.r20,cin=first?p.c6:p.c9,shunt=first?0:p.c10
   const sides=rc.map((r,j)=>{
     const g=1/feed+1/rc[1-j]+1/(r+rb[j])
     const bus=(p.supply/feed+p.sat/rc[1-j]+p.vbe/(r+rb[j]))/g
     const source=r+1/(1/feed+1/rc[1-j])
     const ib=(bus-p.vbe)/(r+rb[j])
     const high=bus-r*ib
     const feedback=rb[j]*cf[j]
     return {high,r:source*rb[j]/(source+rb[j]),tau:cf[j]*r,
       bias:ib*90>(bus-p.sat)/rc[1-j],
       coupling:cin/(cin+shunt+cf[0]+cf[1]+40e-12),
       hold:feedback,delay:(cin+shunt)/g}
   })
   return {sides,state:0,last:-1,edges:0}
 }
 function trigger(pair,fall,time,p){
   const side=pair.sides[pair.state]
   // Common negative kick through C6/C9 and collector-to-base feed-forward.
   const recovery=-Math.expm1(-(time-pair.last)/side.hold)
   const kick=fall*side.coupling*recovery*side.delay/(side.delay+side.tau)
   if(!side.bias||kick<p.vbe-p.sat)return false
   pair.last=time;pair.state^=1;pair.edges++
   return true
 }
 function drive(p,R,volume){
   const bot=p.w1*volume,top=R+p.r21+p.w1-bot
   return {scale:bot/(top+bot),rin:p.r22+top*bot/(top+bot)}
 }
 class Engine{
   constructor(p,key,flute,volume,rate=48000,cuts=[]){
     this.p=p;this.model=solve(p,key,flute);this.rate=rate;this.dt=1/(4*rate)
     this.flute=flute;this.first=latch(p,0);this.second=latch(p,1)
     this.off=cuts.some(i=>i!==7&&(i!==3||!flute))
     this.lfoOn=!cuts.includes(7)
     this.tap=flute?this.first:this.second;this.side=flute?0:1
     this.w=drive(p,this.tap.sides[this.side].r,volume)
     this.t=0;this.next=0;this.edges=0;this.vc=-.65;this.collector=p.sat
     this.v5=0;this.mod=0;this.voltage=0
     const m=this.model
     this.swing=(m.v-p.sat)*(-Math.expm1(-m.a/(p.r8*p.c4)))
     this.valid=Number.isFinite(m.hz)&&m.hz>0&&m.hz<15000&&m.v>p.vbe
     this.z=this.dt/p.c13
     this.rpar=p.r23*p.load/(p.r23+p.load)
     this.alpha=-Math.expm1(-this.dt/this.tap.sides[this.side].tau)
   }
   edge(){
     const p=this.p,m=this.model,l=m.lfo
     const phase=this.t%(l.a+l.b)
     // R4 current into BG1's recovering base perturbs R9/C5.
     const u=phase<l.a?0:Math.exp(-(phase-l.a)/((p.r4+p.r9)*p.c2))
     const mean=(p.r4+p.r9)*p.c2*(-Math.expm1(-l.b/((p.r4+p.r9)*p.c2)))*l.hz
     const target=(u-mean)*(m.v-p.sat)*p.r9/(p.r4+p.r9)
     this.v5+=(target-this.v5)*(-Math.expm1(-1/(m.hz*p.r9*p.c5)))
     // Effective sensitivity includes the unmeasured oscillator supply coupling.
     this.mod=this.lfoOn?p.depth*1.06*this.v5:0
     this.next+=(1+this.mod)/m.hz
     this.edges++
     if(trigger(this.first,this.swing,this.t,p)&&this.first.state===0){
       trigger(this.second,this.first.sides[1].high-p.sat,this.t,p)
     }
   }
   sample(){
     if(this.off||!this.valid)return 0
     const p=this.p
     let total=0
     for(let step=0;step<4;step++){
       if(this.t>=this.next)this.edge()
       this.t+=this.dt
       const high=this.tap.state===this.side
       const target=high?this.tap.sides[this.side].high:p.sat
       this.collector+= (target-this.collector)*(high?this.alpha:1)
       const sink=p.beta*Math.max(0,this.collector*this.w.scale-p.vbe)/this.w.rin
       const d=-p.r23*sink-this.vc
       const plus=d>0
       const h=plus?1/(p.beta10+1):1/(p.beta11+1)
       const threshold=plus?.65:.32
       let i=Math.sign(d)*Math.max(0,Math.abs(d)-threshold)/(this.z+p.r23*h)
       const drop=p.r23*(sink+i*h)
       let vs=p.supply+p.load*(i-drop/p.r23)
       if(vs-drop<p.sat){
         const idle=this.rpar*(p.supply/p.load+p.sat/p.r23)
         i=Math.min(0,(p.sat+.32-idle-this.vc)/(this.z+this.rpar))
         vs=idle+this.rpar*i
       }
       this.vc+=i*this.z
       total+=p.supply-vs
     }
     return this.voltage=total/4
   }
   fill(out){
     for(let j=0;j<out.length;j++)out[j]=this.sample()
     return out
   }
 }
 function measure(engine){
   const n=Math.ceil(engine.rate*Math.max(.04,5/engine.model.freq))
   if(!engine.valid)return 0
   for(let i=0;i<n;i++)engine.sample()
   let sum=0,sq=0
   for(let i=0;i<n;i++){const v=engine.sample();sum+=v;sq+=v*v}
   return Math.sqrt(Math.max(0,sq/n-(sum/n)**2))
 }
 return {create,solve,Engine,measure}
}
const SDQ=buildSDQ()
if(typeof module!=='undefined')module.exports=SDQ




