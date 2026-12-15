// Electrical model. Voltage and time in SI units. Only the K4 passive network is
// solved by transient nodal analysis. CMOS and discrete stages are macromodels.
function electrical(data){
 const P=data.parts, open=new Set(),cuts=new Set()
 function value(id){
  let v=P[id].value
  return parseFloat(v)*({p:1e-12,n:1e-9,u:1e-6,k:1e3,M:1e6}[v.slice(-1)]||1)
 }
 const linked=n=>!open.has(n)
 function supply(on=true,battery=9){
  const v=on&&!cuts.has('K1')?battery:0
  return {V9:v,V8:Math.max(0,Math.min(8,v-.23)),G:0}
 }
 function pitch(n,trim=0){
  // Sum chosen taps. A does not list the 37 resistances. Use calibrated
  // normalized conductance, keeping the unknown RC scale out of the BOM.
  let r=0
  for(let i=0;i<=n;i++)r+=2**((i-21)/12)-(i===0?0:2**((i-1-21)/12))
  return r*440*(1+trim/1000)
 }
 function taps(pos){
  let dest=P.K4.nets[pos]
  return Object.values(P).filter(p=>p.id.startsWith('R')&&p.nets[1]===dest&&!cuts.has(p.id))
 }
 function solve(n,rate,size,pos,trim,extra=0,rail=9){
  const out=new Float32Array(size),f=pitch(n,trim),paths=taps(pos)
  if(!paths.length||!linked('MELODY')||!linked('V9')||!linked('G')||rail<3||['IC1','K4','R32','R33','Q11','Q12','Q13','SK'+(n+1)].some(k=>cuts.has(k)))return out
  const terms=paths.map(p=>[+p.nets[0].slice(1),1/value(p.id)])
  const rs=1/terms.reduce((s,t)=>s+t[1],0),g=1/rs,a=pos===5?0:1/value('R32'),b=1/value('R33'),load=1/value('W1')
  const c=cuts.has('C23')?0:value('C23')*rate
  const d=pos===5&&!cuts.has('C22')?value('C22')*rate:0
  // Nodal matrix [PICK, LP, MELODY], capacitor companion current sources.
  let A=g+a+d,B=a+b+c,C=b+load+d
  const det=A*B*C-A*b*b-B*d*d-C*a*a-2*a*b*d
  const inv=[B*C-b*b,a*C+b*d,a*b+B*d,A*C-d*d,A*b+a*d,A*B-a*a].map(t=>t/det)
  let lp=0,bridge=0,y=0,k=extra>0?1-Math.exp(-1e6/(rate*extra)):1
  for(let i=0;i<size;i++){
   let j=0
   let counter=Math.floor(16*f*i/rate)&15
   for(let [mul,w] of terms)j+=w*((counter&(8/mul))?1:-1)
   let z=d*bridge,x=j+z,h=c*lp
   let pick=inv[0]*x+inv[1]*h-inv[2]*z
   lp=inv[1]*x+inv[3]*h-inv[4]*z
   let result=inv[2]*x+inv[4]*h-inv[5]*z
   bridge=pick-result
   y+=k*(result-y)
   out[i]=Math.tanh(3*y)*rail/9
  }
  return out
 }
 // Reduced-order K2 model. The two pulse inputs act on separate capacitor
 // states. Vbe and saturation are approximated, the RC values come from A.
 function gated(f,rate,count,events,phase=0,rail=9){
  const out=new Float32Array(count),env=new Float32Array(count)
  if(!['CHBUS','G','V8','V9'].every(linked)||rail<3)return {out,env}
  const dt=1/(rate*4),coef=(r,c)=>-Math.expm1(-dt/(value(r)*value(c)))
  const attack=coef('R44','C41'),leak=coef('R44','C43'),tail=coef('R48','C49')
  const ac=coef('R42','C41'),couple=coef('R101','C44'),feedback=coef('R102','C102')
  const bypass=coef('R103','C104'),edge=coef('R44','C42'),gate=coef('R49','C46')
  const r1=51000/value('R43'),r2=51000/value('R42')
  let trigger=0,index=0,en=0,slow=0,prev=0,base=0,collector=0,dc=0,lp=0,tone=0
  for(let i=0;i<count;i++){
   while(index<events.length&&events[index].sample<=i){
    let e=events[index++]
    trigger=e.down?1:.76
   }
   let sum=0
   for(let j=0;j<4;j++){
    trigger*=1-gate
    en+=(trigger-en)*(trigger>en?attack:leak)
    slow+=(trigger-slow)*(trigger>slow?gate:tail)
    let bits=Math.floor(16*((i+j*.25)*f/rate+phase))&15
    let a=bits&8?1:-1,b=bits&4?1:-1
    prev+=ac*(b-prev)
    let bias=(a*r1+(b-prev)*r2)*.45
    // Vary conduction angle with stored charge. No PWM wavetable.
    let drive=rail*(.16*en+.075*slow)
    let current=Math.max(0,Math.min(1,drive*(bias+1.15)-.56))
    base+=edge*(current-base)
    let signal=(base-.36*en)*(en+.4*slow)
    dc+=couple*(signal-dc)
    collector+=feedback*(signal-dc-collector)
    lp+=bypass*(collector-lp)
    tone+=Math.min(1,bypass*(.8+5*en))*(Math.tanh(5*(lp+.55*(collector-lp)))-tone)
    sum+=tone
   }
   env[i]=en;out[i]=sum*.25
  }
  return {out,env}
 }
 function timing(pos,q,mode){
  const pole=common=>P.K3.contacts.find(([i,j,positions])=>i===common&&positions.includes(pos))?.[1]
  const limit=+P.K3.nets[pole(6)].slice(1)
  const state='S'+(q%limit),pin=P.IC3.nets.indexOf(state)+1
  const events=[0,1,2,3].filter(i=>P['CT'+i].nets[0]===state&&!cuts.has('DT'+i)&&!cuts.has('CT'+i))
  const enabled=['TEMPO','V9','G'].every(linked)&&!cuts.has('IC3')&&!cuts.has('IC2')
  const shunt=P.K3.nets[pole(7)]??null
  const trig=enabled&&events.length>0&&state!==shunt
  const down=enabled&&!cuts.has('C53')&&((state==='S0'&&!cuts.has('D52'))||(state==='S4'&&!cuts.has('D51')))
  return {state,pin,limit,trig,down,events:trig?events:[],drum:down&&!mode&&linked('DRUM')&&linked('V8')&&!cuts.has('Q71'),cym:trig&&!mode&&linked('CYM')&&linked('V8')&&!cuts.has('Q81'),chord:!!mode&&(trig||down)&&linked('CHBUS')}
 }
 return {value,open,cuts,linked,supply,pitch,taps,solve,timing,gated}
}
const circuit=electrical(CAD)
