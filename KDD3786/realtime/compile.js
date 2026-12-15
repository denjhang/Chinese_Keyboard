// Exact star-mesh conversion at the unloaded 3R6/7/8 junction. Keep the
// ground return at OSC on the fast side, the DIV shunt on the main side.
function feedbackBoard(data,values,ratio=1,candidate=false){
 const board=structuredClone(data),p=board.parts
 if(values)board.feedback2A.branches.forEach((r,i)=>r.ohm=values[i])
 if(!(Number.isFinite(ratio)&&ratio>0))throw Error('键床倍率无效')
 for(let k=1;k<=37;k++){
  const param=p['RK'+k].params
  if(candidate){
   param.ohm=board.feedback2A.candidate.ohms[k-1]
   param.source=board.feedback2A.candidate.source
  }
  param.ohm*=ratio
  if(!Number.isFinite(param.ohm)||param.ohm<=0)throw Error('RK'+k+' 阻值无效')
 }
 const [clock,a,b,c]=board.feedback2A.branches
 const sum=a.ohm*b.ohm+a.ohm*c.ohm+b.ohm*c.ohm
 if(![clock,a,b,c].every(r=>Number.isFinite(r.ohm)&&r.ohm>0))throw Error('反馈阻值无效')
 p.R16.params.ohm=clock.ohm
 p.R17.params.ohm=sum/b.ohm
 p.R18.params.ohm=sum/a.ohm
 p.R3eq={id:'R3eq',nets:['OSC','G'],params:{ohm:sum/c.ohm}}
 return board
}
function supportedCuts(data,open){
 const links=[...Object.values(data.parts.K4.seriesLinks||{}),'MELODY']
 return [...open].every(k=>links.includes(k))
}
function circuitPlan(data,opt,solver){
 if(opt.q43EB){
  data=structuredClone(data)
  data.parts.Q43.params.BVEBO=opt.q43EB
 }
 if(opt.supplyB){
  data=structuredClone(data)
  for(const [pin,net] of Object.entries(data.supplyB.pins)){
   const [ref,k]=pin.split('.'),nets=data.parts[ref].nets
   if(nets[k-1]!=='V8')throw Error('图 B 供电端子不匹配 '+pin)
   nets[k-1]=net
  }
 }
 if(opt.feedback2A)data=feedbackBoard(data,opt.feedbackValues,opt.ladderRatio,opt.candidate2A)
 const p=data.parts
 const {names,index,res,caps,inverters,junctions,dt}=solver(data,{...opt,compile:true})
 const inner=['B12','B13','KEY','OSC','LIMIT','CLK1']
 const fast=[...inner,'G','VS','DIV'].map(s=>index[s])
 const keys=new Set(Array.from({length:37},(_,i)=>index['K'+(i+1)]))
 const outer=names.filter((s,i)=>!inner.includes(s)&&!keys.has(i)&&s!=='RSP')
 outer.unshift('RSP')
 const n=outer.length,map=outer.concat('G').map(s=>index[s])
 const idx=s=>map.indexOf(index[s])
 const components=[]
 function add(kind,a,b,c,g,h=0,s=0,t=0,bv=0){
 if(keys.has(a)||keys.has(b))return
 const nodes=[a,b,c??index.G]
 let local=nodes.some(k=>fast.slice(0,6).includes(k)),ids=nodes.map(k=>(local?fast:map).indexOf(k))
 if(ids.includes(-1))throw Error('跨分区端口缺失 '+nodes.map(k=>names[k]))
 components.push([+local,kind,...ids,g,h,s,t,bv])
 }
 for(const [a,b,g] of res)add(0,a,b,null,g)
 let probe=null
 const transistors={}
 for(const [a,b,y,r=0,,id,q] of caps){
 const wave=[index.RSP,index.LSP].includes(a)
  const before=components.length
 add(1,a,b,null,dt/(1/y-r),r,+wave)
  if(q){
   const fast=components.at(-1)[0]
   transistors[q]={fast,slot:components.filter(e=>e[0]===fast&&e[1]===1).length-1}
  }
  if(id&&opt.capProbe===id&&components.length>before){
   const fast=components.at(-1)[0]
   const slot=components.filter(e=>e[0]===fast&&e[1]===1).length-1
   probe={id,fast,slot,nets:[...p[id].nets],F:p[id].params.F,ESR:r}
  }
 }
 if(opt.capProbe&&!probe)throw Error(opt.capProbe+' 未装配或未纳入本次求解')
 add(1,index.CLK1,index.G,null,p.IC1.params.Cin??7e-12)
 for(const [a,b,is,vt,s,c,alpha,bv,q] of junctions){
  add(2,a,b,c,is,vt,s,alpha,bv)
  if(q){
   const fast=components.at(-1)[0]
   if(transistors[q].fast!==fast)throw Error('晶体管分区错误 '+q)
   transistors[q].junction=components.filter(e=>e[0]===fast&&e[1]===2).length-1
  }
 }
 if(opt.bjtProbe){
  const [id,terminal]=opt.bjtProbe.split('.'),pin=['C','B','E'].indexOf(terminal)
  if(!transistors[id]||pin<0||probe)throw Error('晶体管探针选择无效')
  const {BF,BR,Is}=p[id].params
  probe={...transistors[id],id:opt.bjtProbe,pin,BF,BR,Is,nets:[p[id].nets[pin],'G']}
 }
 for(const [a,b,d] of inverters)add(3,a,b,index.V9,d.threshold,1/d.Rout)
 const ladder=Array.from({length:37},(_,i)=>{
  const {Ron,Roff}=p['SK'+(i+1)].params
  return [p['RK'+(i+1)].params.ohm,Ron,Roff]
 })
 const taps=[]
 for(let j=0;j<=37;j++){
 let g=0
 for(let k=37;k>=1;k--){
 const sw=p['SK'+k].params
 g=1/(p['RK'+k].params.ohm+1/(g+1/(j===k?sw.Ron:sw.Roff)+1e-9))
 }
 taps.push(g)
 }
 const pins=['FB','NC4','NC5','NC6','F8','F4','F2','F1',...Array.from({length:10},(_,i)=>'S'+i),'NC12','V9','VS','DIV','VCLK',p.IC3.nets[13],'RESET','TP0','TP2','TP3','VO3','VO1','VO4','LSP'].map(idx)
 if(pins.includes(-1))throw Error('数字引脚缺失')
 const setup=[n,1/dt,opt.volts??p.B1.params.V,idx('BAT'),p.IC1.params.threshold,p.IC3.params.threshold,1/p.IC1.params.Rout,1/p.IC3.params.Rout,opt.substeps??Math.max(1,Math.round(dt*768000)),opt.resetSeconds??p.IC3.params.resetSeconds??90e-9]
 const speakers=[]
 const air=opt.speaker==='shared'?1.2*343**2/(p.SP1.params.Vb+p.SP2.params.Vb):0
 const mutualK=air?air*p.SP1.params.Sd*p.SP2.params.Sd:0
 if(['free','sealed','shared'].includes(opt.speaker))for(const id of ['SP2','SP1']){
  const {Re,Le,Bl,Mms,Rms,Cms,Sd,Vb}=p[id].params
  const [a,b]=p[id].nets.map(idx)
  const load=components.find(e=>!e[0]&&e[1]===0&&e[2]===a&&e[3]===b)
  if(!load||load[5]!==1/p[id].params.ohm)throw Error('扬声器端口 '+id)
  load[5]=0 // keep the structural edge for the compiled sparse kernel
  const stiffness=1/Cms+(opt.speaker==='sealed'?1.2*343**2*Sd**2/Vb:air*Sd**2)
  speakers.push([a,b,Re,Le,Bl,Mms,Rms,stiffness,Sd])
 }
 if(probe&&p.Q43.params.BVEBO)probe.eb=p.Q43.params.BVEBO
 const pulse=opt.pulseRefine?[idx('VIB'),transistors.Q91.junction,transistors.Q91.slot,1/768000]:null
 return {setup,components,taps,ladder,pins,rb:p.B1.params.ohm,outer,speakers,mutualK,probe,transistors,pulse,localNewton:!!opt.localNewton,cpDelay:p.IC1.params.cpDelay,edgeMode:!!opt.edgeMode}
}
function makeBoard(module,plan){
 const m=new WebAssembly.Instance(module,{env:Math}).exports
 if(!m.setup(...plan.setup))throw Error('网表容量不足')
 for(const e of plan.components)if(m.elem(...e)<0)throw Error('器件接线错误 '+e)
 for(const s of plan.speakers||[])if(!m.driver(...s))throw Error('扬声器参数错误')
 if(plan.mutualK&&!m.commonAir(plan.mutualK))throw Error('共腔刚度参数错误')
 plan.pins.forEach((x,k)=>m.pin(k,x))
 m.pin(32,plan.outer.indexOf('GQ'))
 plan.taps.forEach((g,k)=>m.tap(k,g))
 const ok=m.start(plan.rb)
 if(plan.localNewton)m.localNewton(1)
 if(plan.edgeMode&&!m.edgeMode(1,plan.cpDelay))throw Error('IC1 delay must be nonnegative and shorter than one frame')
 if(plan.pulse&&!m.followPulse(...plan.pulse))throw Error('Q91 脉冲探针初始化失败')
 if(ok!==1)throw Error('静态工作点未收敛 '+ok)
 function conductance(keys){
  const down=new Set(keys)
  if(!keys.length||keys.some(k=>!Number.isInteger(k)||k<1||k>37))throw Error('按键编号无效')
  let g=0
  for(let i=36;i>=0;i--){
   const [r,on,off]=plan.ladder[i]
   g=1/(r+1/(g+1/(down.has(i+1)?on:off)+1e-9))
  }
  return g
 }
 return {...m,conductance,press(action){
  if(typeof action==='number')return m.press(action)
  const g=conductance(action.keys),slot=Math.min(...action.keys)
  m.tap(slot,g)
  try{m.press(slot)}finally{m.tap(slot,plan.taps[slot])}
 }}
}
// Compare two plans compiled by the same netlist code. Slot 0 is the battery.
function controlChanges(previous,next){
 const a=previous.components,b=next.components,changes=[]
 if(a.length!==b.length||previous.outer.join('|')!==next.outer.join('|'))throw Error('控制器接线变化')
 let slot=0
 for(let i=0;i<a.length;i++){
  const branch=a[i],passive=!branch[0]&&branch[1]===0
  if(passive)slot++
  if(branch.length!==b[i].length||branch.some((x,k)=>x!==b[i][k]&&(!passive||k!==5)))throw Error('控制器端点变化')
  if(branch[5]!==b[i][5]){
   if(!Number.isFinite(b[i][5])||b[i][5]<0)throw Error('控制器电导无效')
   changes.push([slot,branch[2],branch[3],b[i][5]])
  }
 }
 return changes
}
if(typeof module!=='undefined')module.exports={circuitPlan,makeBoard,feedbackBoard,controlChanges}
