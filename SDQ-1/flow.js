// Sample coordinates are shared by every branch and every probe on a sheet.
function flowSignals(bank,key,flute,params,parts){
 const [start,period,b64]=bank.frame||bank.frames[2*key+Number(flute)]
 const values=new Int16Array(Uint8Array.from(atob(b64),x=>x.charCodeAt(0)).buffer)
 const n=bank.n,V={'0':new Float64Array(n)},I={}
 const array=fn=>Float64Array.from({length:n},(_,i)=>fn(i))
 bank.names.forEach((name,j)=>{
   const current=name.startsWith('@')
   const value=array(i=>current?Math.sinh(values[n*j+i]/2400)/1e6:values[n*j+i]/3200)
   if(!current)V[name]=value
   else{
     const [,id,mode]=name.match(/^@(.+)\[(\w+)\]$/)
     I[id.startsWith('qbg')?(mode==='ib'?'base':'q')+id.slice(3):id]=value
   }
 })
 // Reconstruct the ideal open-contact taps from the conducting series path.
 const stop=28-key
 let r=0
 const series=array(i=>(V.tap0[i]-V.b4[i])/params.r6)
 for(let j=0;j<=28;j++){
   if(j&&j<=stop)r+=Math.max(.001,params.ladder[j-1])
   if(j)V['tap'+j]=array(i=>V.tap0[i]+series[i]*r)
   I['rkey'+(29-j)]=j===stop?series:V['0']
   if(j)I['r2_'+j]=j<=stop?array(i=>-series[i]):V['0']
 }
 for(const [id,{a,b,value}] of Object.entries(parts)){
   if(id.startsWith('d1_'))I[id]=I.d1_1
   if(!I[id]&&id.startsWith('r'))I[id]=array(i=>(V[a][i]-V[b][i])/value)
 }
 I.r1w1=series
 I.r1w2=I.r1_7
 I.rw1a=I.r1_21
 I.rw1b=array(i=>I.r1_21[i]-I.r1_22[i])
 // The milliohm switch drops are smaller than the voltage quantization.
 I.rk1a=flute?I.r1_21:V['0'];I.rk1c=flute?V['0']:I.r1_21
 I.rj=I.rk2=array(i=>I.r1_10[i]+I.r1_15[i]+I.r1_20[i]+I.q10[i]+I.ry[i])
 I.vbat=array(i=>-I.rj[i])
 I.drivePair=array(i=>I.base10[i]+I.base11[i])
 I.feedLeft1=array(i=>I.r1_11[i]-I.c1_6[i])
 I.feedLeft2=array(i=>I.r1_16[i]-I.c1_9[i])
 I.feedRight2=array(i=>I.r1_19[i]+I.c1_10[i])
 for(let j=1;j<=11;j++)I['e'+j]=array(i=>I['q'+j][i]+I['base'+j][i])
 return {V,I,n,start,period}
}
function mountFlow(){
 const graph=$('flowGraph'),slider=$('flowTime'),speed=$('flowRate')
 let data,sheet,frame=0,previous=0,paused=false,mode='',cached='',active='',line=null
 let zoom=1,pan=[0,0],drag=null
 const svg=$('schematic')
 const defaults=['keys','c4','c5','c8','k1','speaker','reg','c1']
 function view(){
   const w=900/zoom,h=412/zoom
   pan=[Math.max(0,Math.min(900-w,pan[0])),Math.max(0,Math.min(412-h,pan[1]))]
   svg.setAttribute('viewBox',[...pan,w,h].join(' '))
   svg.classList.toggle('panning',zoom>1)
   $('zoom').textContent=Math.round(zoom*100)+'%'
 }
 function magnify(z,x=.5,y=.5){
   const old=zoom;zoom=Math.min(4,Math.max(1,z))
   pan[0]+=900*x*(1/old-1/zoom);pan[1]+=412*y*(1/old-1/zoom);view()
 }
 $('plusFlow').onclick=()=>magnify(zoom*1.3)
 $('minusFlow').onclick=()=>magnify(zoom/1.3)
 $('zoom').onclick=()=>magnify(1)
 svg.onwheel=e=>{
   if(!e.ctrlKey&&zoom<=1)return
   e.preventDefault()
   const r=svg.getBoundingClientRect();magnify(zoom*Math.exp(-e.deltaY*.002),(e.clientX-r.left)/r.width,(e.clientY-r.top)/r.height)
 }
 svg.onpointerdown=e=>{
   if(zoom<=1||e.target.closest('[data-net],[data-id]'))return
   drag=[e.clientX,e.clientY,...pan];svg.setPointerCapture(e.pointerId)
 }
 svg.onpointermove=e=>{
   if(!drag)return
   const scale=900/zoom/svg.clientWidth
   pan=[drag[2]+(drag[0]-e.clientX)*scale,drag[3]+(drag[1]-e.clientY)*scale];view()
 }
 svg.onpointerup=svg.onpointercancel=()=>drag=null
 const fmt=(x,unit)=>unit==='V'?x.toFixed(3)+' V':Math.abs(x)<.001?(x*1e6).toFixed(2)+' µA':(x*1e3).toFixed(3)+' mA'
 function plot(id,isCurrent=false){
   active=id;line=isCurrent?'I':'V'
   const y=data[line][id],min=Math.min(...y),max=Math.max(...y)
   const scale=Math.max(max-min,1e-10),unit=isCurrent?'A':'V'
   const label=isCurrent?id.replace(/^q/,'BG').replace(/^([rcd])1_/,'1$1').toUpperCase():id==='0'?'GND':id.toUpperCase()
   const branch=sheet.parts[id]
   $('probeName').textContent=(isCurrent?'支路 ':'节点 ')+label+(isCurrent?' · '+branch.a.toUpperCase()+' → '+branch.b.toUpperCase():' · 对地')
   $('probeRange').textContent='最低 '+fmt(min,unit)+'　最高 '+fmt(max,unit)
   graph.setAttribute('points',Array.from(y,(v,i)=>[i*500/(y.length-1),max===min?32:55-46*(v-min)/scale].join(',')).join(' '))
   for(const g of svg.querySelectorAll('[data-id],[data-net]'))g.classList.toggle('picked',isCurrent?g.dataset.id===id:g.dataset.net===id)
   paint(0)
 }
 function choose(e){
   const el=e.target.closest('[data-id],[data-net]')
   if(!el||!data)return
   plot(el.dataset.id||el.dataset.net,!!el.dataset.id)
 }
 svg.onclick=choose
 svg.onkeydown=e=>{if(e.key==='Enter')choose(e)}
 function tint(v){
   if(v<-.02)return '#c499ff'
   if(v<.02)return '#78a7c4'
   return 'hsl('+Math.round(179-48*Math.min(1,v/6))+' 76% '+Math.round(46+23*Math.min(1,v/6))+'%)'
 }
 function paint(delta){
   if(!data||!sheet)return
   const k=Math.floor(frame)%data.n
   const valid=mode==='ok'
   const hint=$('flowHint')
   let note=''
   if(valid){
     const V=name=>data.V[name][k],mv=x=>(x*1000).toFixed(2)+' mA'
     const q=({1:3,2:5,3:7,7:1})[sheet.stage]
     if(q){
       note=[q,q+1].map(i=>'BG'+i+'　基极 '+V('b'+i).toFixed(2)+' V　集电极 '+V('c'+i).toFixed(2)+' V　'+(V('b'+i)>.52?(V('c'+i)<.3?'接近饱和':'导通'):'接近截止')).join('　│　')
     }else if(sheet.stage===5){
       const v=V('vcc')-V('speaker')
       note='扬声器两端　'+v.toFixed(3)+' V　 ·　'+mv(data.I.ry[k])+'　 ·　'+(v>=0?'VCC → 扬声器 → Y−':'Y− → 扬声器 → VCC')
     }else if(sheet.stage===0)note='K'+(sheet.key+1)+' 闭合　 ·　'+(28-sheet.key)+' 段电阻串联　 ·　电流 '+fmt(data.I.r1_6[k],'A')
     else if(sheet.stage===4)note='K1 取 '+(sheet.high?'BG5 的 C5':'BG8 的 C8')+'　 ·　W1 滑臂 '+V('w').toFixed(3)+' V　 →　BG9 基极 '+V('b9').toFixed(3)+' V'
     else note='电源 '+V('vcc').toFixed(2)+' V　 →　1R10 降压 '+(V('vcc')-V('reg')).toFixed(2)+' V　 →　稳压节点 '+V('reg').toFixed(2)+' V'
   }
   hint.hidden=!valid
   if(hint.textContent!==note)hint.textContent=note
   if($('nodeDetails').open||!valid||!delta){
     for(const item of sheet.list){
       const v=data.V[item.name][k]
       item.digit.textContent=valid?v.toFixed(3)+' V':mode==='off'?'0 V':'—'
       item.digit.style.color=valid?tint(v):''
     }
   }
   for(const item of sheet.readings){
     const val=data.V[item.name][k]
     item.digit.textContent=valid?val.toFixed(2)+'V':mode==='off'?'0.00V':'—'
     item.el.style.color=valid?tint(val):'#829298'
   }
   for(const road of sheet.roads){
     const {el,id,sign,net,trail,arrow,length}=road
     el.style.color=valid?tint(data.V[net][k]):'#587079'
     if(!id)continue
     const a=data.I[sign===2?'e'+id.slice(1):id][k]*(sign===2?1:sign)
     const show=valid&&Math.abs(a)>1e-7
     trail.style.opacity=show?1:0
     arrow.style.opacity=show&&length>24?1:0
     if(!show)continue
     road.offset=(road.offset+Math.sign(a)*Math.min(140,16+22*Math.log10(1+Math.abs(a)*1e6))*delta)%22
     trail.style.strokeDashoffset=-road.offset
     if(length>24)arrow.setAttribute('transform',road.place+' rotate('+(a<0?180:0)+')')
   }
   slider.value=k
   $('flowStamp').textContent=valid?((data.start+data.period*k/data.n)/1000).toFixed(4)+' ms':'—'
   $('probeValue').textContent=valid?fmt(data[line][active][k],line==='I'?'A':'V'):'—'
   $('flowCursor').setAttribute('transform','translate('+(k*500/(data.n-1))+' 0)')
   $('flowMonitor').hidden=!valid
 }
 function pause(next){
   paused=next;$('flowPause').textContent=next?'▶ 继续':'Ⅱ 暂停'
   $('flowPause').classList.toggle('on',next)
 }
 $('flowPause').onclick=()=>pause(!paused)
 $('nodeDetails').ontoggle=()=>paint(0)
 $('allNodes').onclick=e=>{const target=e.target.closest('[data-voltage]');if(target)plot(target.dataset.voltage)}
 slider.oninput=()=>{pause(true);frame=+slider.value;paint(0)}
 $('flowStep').onclick=()=>{pause(true);frame=(Math.floor(frame)+1)%data.n;paint(0)}
 function tick(now){
   if(!paused&&mode==='ok'&&svg.getClientRects().length&&now-previous>32){
     const seconds=Math.min(.06,(now-previous)/1000);previous=now
     frame=(frame+seconds*data.n*Number(speed.value)/8)%data.n
     paint(seconds*Number(speed.value))
   }else if(paused||mode!=='ok')previous=now
   requestAnimationFrame(tick)
 }
 function refresh(stage,key,high,on,changed,sourceLabel,custom,p,vol){
   const next=[stage,key,high,custom?JSON.stringify([p,vol]):'default'].join('-')
   mode=!on?'off':changed?'changed':'ok'
   $('flowInfo').textContent=mode==='off'?'电源已断开':changed?'参数或断路状态已改变 · 暂无对应瞬态，请重算或恢复电路':sourceLabel+' · '+(high?'长笛':'单簧管')+(custom?' · ngspice 本次求解 · W1 '+Math.round(vol*100)+'%':' · ngspice 参考回放 · W1 40%')
   if(next!==cached){
     const reset=cached.split('-')[0]!==String(stage)
     cached=next
     const values=custom?p:spiceParams
     sheet=circuitSheet(stage,values,key,high,custom?vol:.4)
     Object.assign(sheet,{stage,key,high})
     data=flowSignals(custom||flowBank,key,high,values,sheet.parts)
     $('allNodes').innerHTML=Object.keys(data.V).sort((a,b)=>a.localeCompare(b,'en',{numeric:true})).map(net=>'<button data-voltage="'+net+'">'+net.toUpperCase()+'<span></span></button>').join('')
     sheet.list=Array.from($('allNodes').children,el=>({name:el.dataset.voltage,digit:el.firstElementChild}))
     svg.innerHTML=sheet.svg
     sheet.readings=Array.from(svg.querySelectorAll('[data-probe]'),el=>({el,name:el.dataset.net,digit:el.querySelector('tspan')}))
     for(const [i,g] of [...svg.querySelectorAll('[data-road]')].entries()){
       const r=sheet.roads[i],path=g.firstElementChild,length=path.getTotalLength()
       const pt=path.getPointAtLength(length*.58),b=path.getPointAtLength(length*.58+1)
       r.el=g;r.length=length;r.offset=0;r.trail=g.querySelector('.flow');r.arrow=g.querySelector('.direction')
       r.place='translate('+pt.x+' '+pt.y+') rotate('+Math.atan2(b.y-pt.y,b.x-pt.x)*180/Math.PI+')'
     }
     if(reset){magnify(1);frame=0}
     if(!reset&&data[line]?.[active])plot(active,line==='I')
     else plot(defaults[stage])
   }
   paint(0)
 }
 requestAnimationFrame(tick)
 return refresh
}
if(typeof module!=='undefined')module.exports=flowSignals

