// SI units. Backward Euler with a Newton KCL solve. Ground is eliminated.
function transient(data,opt={}){
 const cuts=new Set(opt.cuts||[]),links=data.parts.K4.seriesLinks||{}
 for(const id of cuts)if(id!=='MELODY'&&!Object.values(links).includes(id))throw Error('尚未支持此断线求解 '+id)
 const by=data.parts
 const parts=Object.values(by).map(p=>{
  if(p.id!=='W1'||!cuts.has('MELODY'))return p
  if(p.nets[1]!=='MELODY')throw Error('W1 滑臂网络不符')
  return {...p,nets:[p.nets[0],'W1_OPEN',p.nets[2]]}
 })
 const freq={},dt=1/(opt.rate||48000)
 for(const p of parts)for(const s of p.nets)freq[s]=(freq[s]||0)+1
 const names=Object.keys(freq).filter(s=>s!=='G').sort((a,b)=>freq[a]-freq[b])
 const N=names.length,index=Object.fromEntries(names.map((s,i)=>[s,i]))
 index.G=N
 const A=new Float64Array(N*N),rhs=new Float64Array(N+1),v=new Float64Array(N+1),prev=v.slice(),cols=new Int32Array(N)
 const devices=parts.map(p=>({...p,n:p.nets.map(s=>index[s]),d:p.params}))
 const trans=devices.filter(p=>p.id[0]==='Q'),junctions=[],caps=[],res=[],inverters=[]
 // SPICE IS is transport saturation current, alphaF*IES = alphaR*ICS.
 function junctionModel(id,d){
  const af=d.BF/(1+d.BF),ar=d.BR/(1+d.BR)
  const transport=opt.transportIS===true||(opt.transportIS==='gate'&&(id==='Q91'||id==='Q92'))
  return {af,ar,ies:transport?d.Is/af:d.Is,ics:transport?d.Is/ar:d.Is,
          vt:transport?300.15*1.380649e-23/1.602176634e-19:.02585}
 }
 let time=0,supply=0,dc=true,peak=0,iterations=0
 function resistor(a,b,r){if(a!==b)res.push([a,b,1/r])}
 for(let {id,n:[a,b,c],n,d,value} of devices){
 if(opt.ampBuild&&data.ampOmissions[opt.ampBuild].includes(id))continue
 const t=id[0]
 if(t==='R'||id.startsWith('SP')||t==='J')resistor(a,b,d.ohm)
 if(t==='C')caps.push([a,b,1/(dt/d.F+d.ESR),d.ESR,undefined,id])
 if(t==='Q'){
 const {af,ar,ies,ics,vt}=junctionModel(id,d)
 junctions.push([b,c,ies,vt,value==='9012'?-1:1,a,af,0,id],[b,a,ics,vt,value==='9012'?-1:1,c,ar])
 if(id==='Q43'&&d.BVEBO){
 if(!(d.BVEBO>0&&d.IBEref>0&&d.IBEref<.1&&d.VEscale>0))throw Error('Invalid reverse BE model')
 junctions.push([c,b,d.IBEref,d.VEscale,1,null,0,d.BVEBO])
 }
 caps.push([b,c,d.Cbe/dt,0,undefined,undefined,id],[b,a,d.Cbc/dt])
 }
 if(t==='D'||t==='L')junctions.push([a,b,d.Is,.02585*d.N,1,null,0,0],[b,a,1e-6,.05,1,null,0,d.BV])
 if(t==='W'){
 if(id==='W5'&&opt.fixedW5>0){resistor(a,b,opt.fixedW5);continue}
 let f=Math.min(.9999,Math.max(.0001,(opt[id]??50)/100))
 resistor(a,b,d.ohm*(1-f));resistor(b,c,d.ohm*f)
 }
 if(t==='K'||id.startsWith('SK')){
 function sw(x,y,on){resistor(n[x],n[y],on?d.Ron:d.Roff)}
 if(id==='K1')sw(0,1,opt.power!==false)
 if(t==='S')sw(0,1,false)
 if(id==='K2'||id==='K3')for(const [x,y,positions] of by[id].contacts)
  sw(x,y,positions.includes(id==='K2'?Number(!!opt.mode):opt.style??0))
 if(id==='K4')for(const [x,y,positions] of by.K4.contacts){
  // Eliminate the dangling terminal but keep the sparse stamp order.
  if(cuts.has(links[x])||cuts.has(links[y]))res.push([n[x],n[y],0])
  else sw(x,y,positions.includes(opt.tone??0))
 }
 }
 if(t==='I'){
 const pins=id==='IC1'?[3,4,5,6,11,12,13,14]:id==='IC2'?[2,4,6,8,10,12]:[1,2,3,4,5,6,7,9,10,11,12]
 for(const j of pins)caps.push([n[j-1],N,d.Cout/dt])
 if(id==='IC2')for(const j of pins){
 const input=n[j<=6?j-2:j]
 inverters.push([input,n[j-1],d])
 caps.push([input,N,(d.Cin??7e-12)/dt])
 }
 }
 }
 function jac(a,b,k,g){if(k===N)return;if(a!==N)A[a*N+k]+=g;if(b!==N)A[b*N+k]-=g}
 function branch(a,b,g,offset=0){
 const i=g*(v[a]-v[b])+offset
 rhs[a]-=i;rhs[b]+=i;jac(a,b,a,g);jac(a,b,b,-g)
 }
 const V=index.V9
 if(opt.compile)return {names,index,res,caps,inverters,junctions,dt}
 let ca=0,cb=0,beat=0,last=[false,false,false],outputs=[],loop=null,edges=0
 function digital(){
 const threshold=id=>Math.max(.5,v[V])*by[id].params.threshold
 const high=(s,id='IC1')=>v[index[s]]>threshold(id)
 const clocks=[high('VCLK'),high('CLK1'),high(by.IC3.nets[13],'IC3')]
 if(!last[0]&&clocks[0])ca=(ca+1)%16
 const rises=loop?loop.edges:Number(!last[1]&&clocks[1])
 edges+=rises;cb=(cb+rises)%16
 if(high('RESET','IC3'))beat=0
 else if(!last[2]&&clocks[2])beat=(beat+1)%10
 last=clocks;outputs=[]
 function drive(s,on,id){outputs.push([index[s],on?V:N,1/by[id].params.Rout])}
 for(let j=0;j<4;j++){
 drive(['FB','NC4','NC5','NC6'][j],ca&(1<<j),'IC1')
 drive(['F8','F4','F2','F1'][j],cb&(1<<j),'IC1')
 }
 for(let j=0;j<10;j++)drive('S'+j,j===beat,'IC3')
 drive('NC12',beat<5,'IC3')
 }
 // Symbolic fill pattern of the device graph, including both CMOS rail states.
 const graph=names.map(()=>new Set())
 function edge(a,b){if(a!==N&&b!==N&&a!==b){graph[a].add(b);graph[b].add(a)}}
 for(const {n} of devices)for(const a of n)for(const b of n)edge(a,b)
 edge(index.CLK1,V)
 const upper=graph.map((adj,i)=>{
 const u=Int32Array.from([...adj].filter(j=>j>i))
 for(const a of u)for(const b of u)edge(a,b)
 return u
 })
 const key=devices.find(p=>p.id==='SK'+(opt.key??16))
 function bcCharge(x){
 const d=Math.max(0,x-.375),u=1-(x-d)/.75,c=u**(-.33)
 return [.75*(1-u*c)/.67+c*d*(1+.165*d/.375),c*(1+.33*d/.375)]
 }
 function newton(sub=1){
 for(let iter=0;iter<(dc?45:14);iter++){
 iterations++;A.fill(0);rhs.fill(0)
 for(let k=0;k<N;k++)branch(k,N,k===index.GQ?3e-12:1e-9)
 for(const [a,b,g] of res)branch(a,b,g)
 if(!dc&&key)branch(key.n[0],key.n[1],1/key.d.Ron-1/key.d.Roff)
 if(!dc)for(const [a,b,g,esr=0,chargeVoltage] of caps){
 const y=sub*g/(1+(sub-1)*esr*g)
 if(a===index.GB&&b===index.GQ){
 const z=v[a]-v[b],[q,slope]=bcCharge(z)
 branch(a,b,y*slope,y*(q-bcCharge(prev[a]-prev[b])[0]-z*slope))
 }else branch(a,b,y,-y*(esr?chargeVoltage:prev[a]-prev[b]))
 }
 const bat=by.B1.params,ac=by.T1.params
 if(opt.ac)branch(index.AC1,index.AC2,1/ac.ohm,-Math.SQRT2*ac.Vrms*Math.sin(2*Math.PI*ac.Hz*time)/ac.ohm)
 else branch(index.BAT,N,1/bat.ohm,-supply*(opt.volts??bat.V)/bat.ohm)
 if(opt.clock)branch(index.CLK1,(time*opt.clock)%1>.5?V:N,.01)
 for(const [a,b,g] of outputs)branch(a,b,g)
 for(const [a,b,d] of inverters){
 const z=Math.tanh(2*(v[a]-d.threshold*v[V])),f=(1-z)*.5,g=1/d.Rout
 branch(b,N,g,-g*v[V]*f)
 const k=g*v[V]*(1-z*z)
 jac(b,N,a,k);jac(b,N,V,-g*f-k*d.threshold)
 }
 for(const [a,b,is,vt,s,c,alpha,bv=0] of junctions){
 const x=(s*(v[a]-v[b])-bv)/vt,limit=Math.log(.1/is),e=is*Math.exp(Math.min(limit,x)),g=e/vt
 const i=s*(e*(1+Math.max(0,x-limit))-(bv?0:is))
 rhs[a]-=i*(1-alpha);rhs[b]+=i
 if(alpha){rhs[c]-=i*alpha;jac(c,b,a,g*alpha);jac(c,b,b,-g*alpha)}
 jac(a,b,a,g*(1-alpha));jac(a,b,b,-g*(1-alpha))
 }
 if(loop){
 rhs[index.VS]-=loop.supply;rhs[index.DIV]-=loop.feedback
 for(let i=0;i<loop.ids.length;i++){
 const k=loop.ids[i]
 A.fill(0,k*N,(k+1)*N);A[k*N+k]=1;rhs[k]=loop.x[i]-v[k]
 }
 }
 // Resolve the DC neighbours of the four ngspice .ic nodes before release.
 if(dc)for(const s of ['TP2','TP3','VO1','VO4'])branch(index[s],N,1e5)
 let err=0
 for(let i=0;i<N;i++)err=Math.max(err,Math.abs(rhs[i]))
 if(err<1e-8&&(index.GQ===undefined||Math.abs(rhs[index.GQ])<1e-12)){
 if(!dc){
 peak=Math.max(peak,err)
 // Commit dielectric voltage only after acceptance, including both half steps.
 // The terminal voltage includes ESR * I and cannot serve as capacitor state.
 for(const cap of caps)if(cap[3]){
 const [a,b,g,r,u]=cap
 const terminal=v[a]-v[b],i=sub*g*(terminal-u)/(1+(sub-1)*r*g)
 cap[4]=terminal-r*i
 }
 }
 return
 }
 // Eliminate only structurally reachable coefficients. KCL is rechecked after each solve.
 for(let i=0;i<N;i++){
 const u=upper[i]
 const r=i*N,inv=1/A[r+i];let count=0
 if(!Number.isFinite(inv))throw Error('奇异节点 '+names[i])
 for(let l=0;l<u.length;l++){const j=u[l];if(A[r+j])cols[count++]=j}
 for(let z=0;z<u.length;z++){
 const k=u[z]
 const h=k*N;if(!A[h+i])continue
 const m=A[h+i]*inv;rhs[k]-=m*rhs[i]
 for(let l=0;l<count;l++){const j=cols[l];A[h+j]-=m*A[r+j]}
 }
 }
 for(let i=N-1;i>=0;i--){
 const u=upper[i]
 for(let l=0;l<u.length;l++){const j=u[l];rhs[i]-=A[i*N+j]*rhs[j]}
 rhs[i]/=A[i*N+i]
 }
 rhs[N]=0
 let scale=1
 for(const [a,b,is,vt,s,,,bv=0] of junctions){
 const step=s*(rhs[a]-rhs[b]),allow=Math.max(.09,bv+.45-s*(v[a]-v[b]))
 if(step>allow)scale=Math.min(scale,allow/step)
 }
 for(let k=0;k<N;k++)v[k]+=scale*rhs[k]
 }
 if(dc||sub>=65536)throw Error('未收敛 · '+(time*1000).toFixed(4)+' ms · '+names[rhs.slice(0,N).findIndex(x=>Math.abs(x)>.001)])
 v.set(prev)
 time-=dt/(2*sub)
 newton(sub*2)
 prev.set(v)
 time+=dt/(2*sub)
 newton(sub*2)
 }
 digital()
 for(let j=1;j<=12;j++){supply=j/12;newton()}
 dc=false
 if(key&&!opt.clock&&opt.split!==false){
 const make=typeof pitchLoop==='function'?pitchLoop:require('./oscillator')
 loop=make(by,index,v,opt.key??16,dt,opt.substeps??Math.max(1,Math.round(dt*768000)))
 const inside=new Set(loop.ids)
 for(const list of [caps,junctions,res])for(let k=list.length-1;k>=0;k--){
 const [a,b]=list[k]
 if((inside.has(a)||inside.has(b))&&!(a===index.KEY&&b===index.K1))list.splice(k,1)
 }
 }
 for(const cap of caps)if(cap[3])cap[4]=v[cap[0]]-v[cap[1]]
 const samples=[],steps=Math.round((opt.ms||5)*.001/dt)
 for(let j=1;j<=steps;j++){
 time=j*dt;prev.set(v);loop?.advance();digital();newton();samples.push(v.slice(0,N))
 if(j%96===0)opt.progress?.(j/steps)
 }
 const q=trans.map(({id,n:[c,b,e],value,d})=>{
 const s=value==='9012'?-1:1
 const {af,ies,ics,vt}=junctionModel(id,d)
 const current=(k,is)=>s*is*Math.expm1(s*(v[b]-v[k])/vt)
 const f=current(e,ies),r=current(c,ics)
 let eb=0
 if(id==='Q43'&&d.BVEBO){
 const z=(v[e]-v[b]-d.BVEBO)/d.VEscale,lim=Math.log(.1/d.IBEref)
 eb=d.IBEref*Math.exp(Math.min(lim,z))*(1+Math.max(0,z-lim))
 }
 return {id,Vbe:v[b]-v[e],Vce:v[c]-v[e],Ic:f*af-r,Ib:f/(1+d.BF)+r/(1+d.BR)-eb}
 })
 return {names,samples,q,dt,peak,iterations,edges,localPeak:loop?.peak,localIterations:loop?.iterations}
}
if(typeof module!=='undefined')module.exports=transient

