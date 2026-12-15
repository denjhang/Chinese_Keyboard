// Multirate subcircuit. C12 and C14 separate the fast regenerative loop
// from the supply and vibrato nodes. Return integrated interface currents.
function pitchLoop(by,index,v,key,dt,steps){
 const ids=['B12','B13','KEY','OSC','LIMIT','CLK1'].map(s=>index[s])
 const vs=index.VS,div=index.DIV
 const x=Float64Array.from([...ids,vs,div,index.G],i=>v[i]),old=x.slice()
 const m=new Float64Array(36),b=new Float64Array(9)
 const ohm=id=>by[id].params.ohm
 let load=0
 for(let k=37;k>=1;k--){
 const sw=by['SK'+k].params
 load=ohm('RK'+k)+1/(load+1/(k===key?sw.Ron:sw.Roff)+1e-9)
 load=1/load
 }
 const resist=[[0,6,1/ohm('R13')],[0,4,1/ohm('R14')],[1,6,1/ohm('R15')],[3,5,1/ohm('R16')],[3,7,1/ohm('R17')],[2,8,load]]
 if(by.R3eq)resist.push([3,8,1/ohm('R3eq')])
 const caps=[[2,3,by.C13.params.F,by.C13.params.ESR],[5,8,by.IC1.params.Cin??7e-12,0]]
 const d=by.D13.params
 const junc=[[4,8,d.Is,.02585*d.N,0,8,0],[8,4,1e-6,.05,d.BV,8,0]]
 for(const [id,c,a,e] of [['Q12',1,0,2],['Q13',6,1,3]]){
 const q=by[id].params
 junc.push([a,e,q.Is,.02585,0,c,q.BF/(1+q.BF)],[a,c,q.Is,.02585,0,e,q.BR/(1+q.BR)])
 caps.push([a,e,q.Cbe,0],[a,c,q.Cbc,0])
 }
 function stamp(a,c,k,g){
 if(k>=6)return
 if(a<6)m[6*a+k]+=g
 if(c<6)m[6*c+k]-=g
 }
 function branch(a,c,g,i){
 b[a]-=i;b[c]+=i;stamp(a,c,a,g);stamp(a,c,c,-g)
 }
 const loop={ids,x,supply:0,feedback:0,edges:0,iterations:0,peak:0,advance}
 let high=x[5]>v[index.V9]*by.IC1.params.threshold,threshold
 let dielectric=x[2]-x[3]
 function step(h,depth){
 old.set(x)
 for(let iter=0;iter<15;iter++){
 loop.iterations++;m.fill(0);b.fill(0)
 for(let i=0;i<6;i++){m[i*7]=1e-9;b[i]=-x[i]*1e-9}
 for(let k=0;k<resist.length;k++){
 const r=resist[k],a=r[0],c=r[1],g=r[2]
 branch(a,c,g,g*(x[a]-x[c]))
 }
 for(let k=0;k<caps.length;k++){
 const r=caps[k],a=r[0],c=r[1],g=1/(h/r[2]+r[3])
 branch(a,c,g,g*(x[a]-x[c]-(k===0?dielectric:old[a]-old[c])))
 }
 for(let k=0;k<junc.length;k++){
 const r=junc[k],a=r[0],e=r[1],is=r[2],vt=r[3],c=r[5],alpha=r[6]
 const z=(x[a]-x[e]-r[4])/vt,limit=Math.log(.1/is),y=is*Math.exp(Math.min(z,limit)),g=y/vt
 const i=y*(1+Math.max(0,z-limit))-is
 b[a]-=i*(1-alpha);b[e]+=i;b[c]-=i*alpha
 stamp(a,e,a,g*(1-alpha));stamp(a,e,e,-g*(1-alpha))
 stamp(c,e,a,g*alpha);stamp(c,e,e,-g*alpha)
 }
 let err=0
 for(let i=0;i<6;i++)err=Math.max(err,Math.abs(b[i]))
 if(err<1e-9){
 const terminal=x[2]-x[3]
 dielectric=terminal-caps[0][3]*(terminal-dielectric)/(h/caps[0][2]+caps[0][3])
 loop.peak=Math.max(loop.peak,err)
 loop.supply-=b[6]*h/dt;loop.feedback-=b[7]*h/dt
 if(!high&&x[5]>threshold)loop.edges++
 high=x[5]>threshold
 return
 }
 for(let i=0;i<6;i++)for(let k=i+1;k<6;k++){
 const t=m[k*6+i]/m[i*7]
 if(!t)continue
 b[k]-=t*b[i]
 for(let l=i+1;l<6;l++)m[k*6+l]-=t*m[i*6+l]
 }
 for(let i=5;i>=0;i--){
 for(let j=i+1;j<6;j++)b[i]-=m[i*6+j]*b[j]
 b[i]/=m[i*7]
 }
 b[6]=b[7]=b[8]=0
 let scale=1
 for(let k=0;k<junc.length;k++){
 const r=junc[k],a=r[0],e=r[1],delta=b[a]-b[e]
 if(delta>0)scale=Math.min(scale,Math.max(.09,r[4]+.45-x[a]+x[e])/delta)
 }
 for(let i=0;i<6;i++)x[i]+=scale*b[i]
 }
 if(depth>=16)throw Error('主振荡器未收敛')
 x.set(old);step(h/2,depth+1);step(h/2,depth+1)
 }
 function advance(){
 loop.supply=loop.feedback=loop.edges=0
 threshold=v[index.V9]*by.IC1.params.threshold
 x[6]=v[vs];x[7]=v[div]
 for(let i=0;i<steps;i++)step(dt/steps,0)
 }
 return loop
}
if(typeof module!=='undefined')module.exports=pitchLoop
