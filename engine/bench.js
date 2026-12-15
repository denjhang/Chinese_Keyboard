// Each row carries the actual SPICE terminal order. A filled dot joins a bus.
function sheets(s,k){
 const groups={}
 let section=''
 for(const line of s.split('\n').slice(1)){
  if(!/^[RCQDVE]/.test(line))continue
  const [id,...p]=line.split(/\s+/),kind=id[0]
  if(/^V(bat|reg|r)$|^Rdummy$/.test(id))section='供电与参考端'
  else if(k===49)section='颤音振荡'
  else if(k===54){
   if(id==='Vhit')section='触发输入'
   if(id==='Rin')section='低鼓 · 双 T'
   if(id==='Rdrive')section='高音打击'
  }else{
   if(id==='R1')section=k>=50?'节奏时钟':'主振荡'
   if(/^(Rbase|Rtap0)$/.test(id))section='键阻链'
   if(id==='R4'&&k<49)section='主振荡'
   if(/^Cin[357]$/.test(id))section='分频 ÷'+(1<<((+id.at(-1)-1)/2))
   if(id==='R13')section='音色选通'
   if(id==='Rmix1')section='音色混合'
   if(id.startsWith('Ebuf'))section=['风琴','双簧管','电子','笛与单簧管'][+id.at(-1)]+' · 输入'
   if(id.startsWith('Rin'))section=section.replace('输入','功放')
   if(id.startsWith('Rpull'))section='矩阵 · 端子 '+[15,13,11,14][+id.at(-1)]
   if(id.startsWith('RK6'))section='K6 接线'
  }
  const nodes=p.slice(0,kind==='Q'?3:kind==='E'?4:2)
  ;(groups[section]??=[]).push({id,kind,nodes,value:p.slice(nodes.length).join(' ')})
 }
 return groups
}
function decode(f){
 const a=new Float32Array(Uint8Array.from(atob(f.data),c=>c.charCodeAt(0)).buffer)
 const v={'0':new Float32Array(f.n)}
 f.names.forEach((n,j)=>v[n]=a.subarray(j*f.n,(j+1)*f.n))
 return v
}
const current=id=>'@'+id.toLowerCase()
function pairDrawing(parts){
 const pair=parts.filter(p=>p.kind==='Q')
 if(pair.length!==2||!pair.every(p=>p.nodes[2]==='0'))return
 const div=parts.some(p=>p.id.startsWith('Cin')),lfo=pair[0].id==='Q39'
 const w=lfo?1150:800,h=lfo?580:480
 const nets=new Map(),symbols=new Map()
 const path=d=>'<path d="'+d+'"/>'
 const txt=(x,y,t,c='label')=>'<text class="'+c+'" x="'+x+'" y="'+y+'">'+t+'</text>'
 function net(n,d,x,y,dots=[],title=n){
  nets.set(n,path(d)+dots.map(([a,b])=>'<circle class="dot" cx="'+a+'" cy="'+b+'" r="4"/>').join('')+
   txt(x,y,title)+txt(x,y+16,'','meter'))
 }
 function part(p,x,y,angle,tx,ty){
  if(!p)return
  const shape={R:'M-40 0H-23V-8H23V8H-23V0M23 0H40',C:'M-40 0H-5M-5 -15V15M5 -15V15M5 0H40',
   Q:'M0 -40V-24L13 -10M13 -20V20M13 0H40M13 10L0 24V40M1 14L0 24L10 22M-29 0a29 29 0 1 0 58 0a29 29 0 1 0 -58 0'}[p.kind]
  const transform=p.kind==='Q'?'scale('+angle+' 1)':'rotate('+angle+')'
  let value=p.kind==='Q'?'':p.value
  if(p.kind==='C'&&+value>0&&+value<1e-6)value=+(+value*1e9).toPrecision(4)+'n'
  if(p.kind==='R'&&+value>=1000&&+value<1e6)value=+(+value/1000).toPrecision(4)+'k'
  symbols.set(current(p.id),'<g transform="translate('+x+' '+y+') '+transform+'">'+path(shape)+
   '<g transform="translate('+(p.kind==='Q'?'0 -33) rotate(90)':'-32 0)')+'"><path class="arrow" d="M-5 -4L5 0L-5 4Z"/></g></g>'+
   txt(tx,ty,p.id+' '+value)+txt(tx,ty+16,'','amps'))
 }
 const find=(a,b,k='R')=>parts.find(p=>p.kind===k&&p.nodes.join()===a+','+b)
 const feed=div?parts[0].nodes[1]:'reg'
 if(div){
  net('reg','M400 18V28',460,18)
  part(find('reg',feed),400,68,90,463,65)
  net(feed,'M400 108V122M160 143V122H640V143M160 122V72H120',295,100,[[400,122],[160,122]])
  net(parts[0].nodes[0],'M10 72H40',26,95)
  part(parts[0],80,72,0,80,30)
 }else net('reg','M65 45H720M160 45V90 M640 45V90M480 45V90'+(lfo||find('reg','b2')?'M320 45V90':''),64,25,
  [160,480,640,...(lfo||find('reg','b2')?[320]:[])].map(x=>[x,45]))
 pair.forEach((q,j)=>{
  const [c,b]=q.nodes,other=pair[1-j].nodes[1],x=j?640:160,u=j?480:320,s=j?-1:1
  const cy=div?183:130,by=div?292:232
  part(find(feed,c),x,cy,90,x-65*s,cy-4)
  part(q,x,380,s,x-62*s,377)
  net(c,'M'+x+' '+(cy+40)+'V340M'+x+' '+by+'h'+40*s+
    (div?'M'+x+' 240h'+40*s:'')+(j?'M640 316H'+(lfo?710:760):'')+(!j&&lfo?'M160 316H28V528H500':''),
    j?716:92,295,[[x,by],...(div?[[x,240]]:[]),...(j||lfo?[[x,316]]:[])])
  part(find(c,other,'C'),x+80*s,by,j?180:0,x+80*s,by+(div?29:-34))
  if(div)part(find(c,other),x+80*s,240,j?180:0,x+80*s,204)
  else if(lfo&&!j){
   part(find('reg','trim'),320,130,90,380,126)
   net('trim','M320 170V180',265,142)
   part(find('trim','b2'),320,220,90,384,214)
  }else part(find('reg',other),u,130,90,u-76*s,126)
  const port=!div&&!lfo&&!find('reg',other)
  const y=div?240:port?120:lfo&&!j?260:170
  const line=lfo&&!j?'M280 232H294V270H320':'M'+(x+120*s)+' '+by+'H'+u
  net(other,line+'M'+u+' '+y+'V'+(div?292:278)+'L'+(800-u)+' 380H'+(800-x-40*s)+
    (div?'M'+(x+120*s)+' 240H'+u:''),u,port?91:416,
    div?[]:[[u,lfo&&!j?270:by]],port?'键阻链 · '+other:other)
 })
 net('0','M160 420V450H640M640 420V450M400 450V460M385 460H415M390 466H410M395 472H405',74,442,[[400,450]],'GND')
 if(lfo){
  part(find('c2','mod','C'),750,316,0,750,251)
  net('mod','M790 316H860',825,344)
  part(find('mod','out'),900,316,0,900,275)
  net('out','M940 316H1100M1040 316V340M980 316V528H580',1082,275,[[980,316],[1040,316]])
  part(find('out','0','C'),1040,380,90,1096,377)
  net('0','M160 420V450H1040V420M640 420V450M400 450V460M385 460H415M390 466H410M395 472H405',74,442,[[400,450],[640,450]],'GND')
  part(find('out','c1'),540,528,180,540,505)
 }
 if(parts.some(p=>!symbols.has(current(p.id))||p.nodes.some(n=>!nets.has(n))))return
 return '<svg class="pair" xmlns="http://www.w3.org/2000/svg" width="'+w+'" height="'+h+'" viewBox="0 0 '+w+' '+h+'">'+
  [...nets,...symbols].map(([n,g])=>'<g data-pick="'+n+'" tabindex="0">'+g+'</g>').join('')+'</svg>'
}
function schematic(parts,matrix=false){
 const drawing=!matrix&&pairDrawing(parts)
 if(drawing)return drawing
 const nets=[...new Set(parts.flatMap(p=>p.nodes))]
 const width=Math.max(800,520+nets.length*46),height=74+parts.length*84
 const x=n=>42+nets.indexOf(n)*46,X=width-247
 const path=d=>'<path d="'+d+'"/>'
 const text=(a,b,t,cls='')=>'<text class="'+cls+'" x="'+a+'" y="'+b+'">'+t+'</text>'
 const link=(n,content)=>'<g data-pick="'+n+'" tabindex="0">'+content+'</g>'
 let svg='<svg xmlns="http://www.w3.org/2000/svg" width="'+width+'" height="'+height+'" viewBox="0 0 '+width+' '+height+'">'
 for(const n of nets){
  const u=x(n)
  svg+=link(n,path('M'+u+' 50V'+(height-12))+text(u,20,n,'label')+text(u,40,'','meter'))
 }
 parts.forEach(({id,kind,nodes,value},j)=>{
  const y=100+j*84,[a,b,c,d]=nodes,net=kind==='Q'?c:b
  const tap=(n,z,end,back=false)=>'<circle class="dot" cx="'+x(n)+'" cy="'+z+'" r="4"/>'+path('M'+(back?end:x(n))+' '+z+'H'+(back?x(n):end))
  const symbols={
   R:'M-40 0H-26V-9H26V9H-26V0M26 0H40',
   C:'M-40 0H-5M-5 -15V15M5 -15V15M5 0H40',
   D:'M-40 0H-12V-12L12 0L-12 12V0M12 -12V12M12 0H40',
   V:'M-40 0H-17A17 17 0 1 0 17 0A17 17 0 1 0 -17 0M17 0H40M-12 0H-4M-8 -4V4M4 0H12',
   E:'M-40 0H-21L0 -16L21 0L0 16L-21 0M21 0H40M-13 0H-5M-9 -4V4M5 0H13',
   Q:'M-40 0H-24L-9 12M-16 12H16M0 12V25M9 12L24 0H40'+(value==='P'?'M15 2L12 10L21 10':'M14 0L22 2L20 10')
  }
  const key=current(id)
  let body=tap(a,y-10,X-72)+path('M'+(X-72)+' '+(y-10)+'v10h32')+
   tap(net,y+30,X+72,true)+path('M'+(X+40)+' '+y+'h32v30')
  if(kind==='Q')body+='<g>'+tap(b,y+20,X-12)+path('M'+(X-12)+' '+(y+20)+'v5h12')+'</g>'
  body+='<g transform="translate('+X+' '+y+')">'+path(symbols[kind])+'</g>'
  body+=text(X-137,y-20,id,'label')+text(X,y-23,value.startsWith('PULSE')?'PULSE':value,'label')
  body+=text(X+154,y-15,'','amps')+text(X+154,y+10,nodes.join(' / '),'pins')
  if(kind==='E')body+=text(X-125,y+9,'控制 '+c+' − '+d)
  body+='<path class="arrow" transform="translate('+(X-55)+' '+y+')" d="M-6 -5L5 0L-6 5Z"/>'
  svg+=link(key,body)
 })
 return svg+'</svg>'
}
if(typeof module!=='undefined')module.exports={sheets,decode,schematic,current}
else mountBench()
function mountBench(){
 const $=id=>document.getElementById(id),model=document.body.dataset.model
 const hosted=location.protocol==='http:'
 const options=(el,arr)=>el.replaceChildren(...arr.map((s,i)=>new Option(s,i)))
 options($('key'),frames.map((f,k)=>k<49?'键 '+(k+1)+' · '+['C','C♯','D','D♯','E','F','F♯','G','G♯','A','A♯','B'][k%12]+(2+Math.floor(k/12)):k===49?'颤音':k===54?'打击乐':'节奏 · K6-'+(k-50)))
 let k=33,groups,stage='',f,signals,parts,chosen='',edits={},version=0,i=0,paused=false,items,scale=1
 const dirty=()=>!f
 const changed=()=>Object.keys(edits).length>0
 const source=()=>frames[k].s.split('\n').map(l=>{
  const p=l.split(/\s+/),id=p[0]
  if(Object.hasOwn(edits,id)){p[3]=edits[id]??(id[0]==='R'?1e12:1e-18);return p.join(' ')}
  return l
 }).join('\n')
 function load(frame){
  version++;f=frame;signals=f?decode(f):null;i=0
  groups=sheets(source(),k)
  parts=Object.values(groups).flat()
  options($('stage'),Object.keys(groups))
  if(!groups[stage])stage=Object.keys(groups)[1]
  $('msg').textContent=!f?'已修改，参考波形已隐藏。请重算或恢复。':changed()?'ngspice · 本次重算':'ngspice · 默认瞬态'
  $('solve').disabled=!hosted||!changed()
  $('time').max=f?f.n-1:0
  show()
 }
 function show(){
  $('stage').selectedIndex=Object.keys(groups).indexOf(stage)
  const drawing=pairDrawing(groups[stage])
  $('layout').disabled=!drawing
  $('layout').options[0].text=drawing?'原图式布局':'端子矩阵（未重排）'
  $('map').innerHTML=drawing&&!$('layout').selectedIndex?drawing:schematic(groups[stage],true)
  fit()
  items=[...$('map').querySelectorAll('[data-pick]')].map(g=>({g,n:g.dataset.pick,read:g.querySelector('.meter,.amps'),arrow:g.querySelector('.arrow')}))
  const keys=items.map(a=>a.n)
  options($('probe'),keys.map(n=>n.startsWith('@')?'电流 '+parts.find(p=>current(p.id)===n).id:'电压 '+n))
  if(!keys.includes(chosen))chosen=current(groups[stage][0].id)
  choose(chosen)
 }
 function choose(n){
  chosen=n
  const p=parts.find(p=>current(p.id)===n)
  $('probe').selectedIndex=items.findIndex(a=>a.n===n)
  items.forEach(a=>a.g.classList.toggle('selected',a.n===n))
  $('detail').textContent=p?p.id+'　'+p.nodes.join(' → ')+'　'+p.value+(p.kind==='Q'?'　C / B / E，显示集电极电流':''):'节点 '+n+' 对地'
  $('edit').hidden=!p||!['R','C'].includes(p.kind)
  if(!$('edit').hidden){
   $('unit').textContent=p.kind==='R'?'Ω':'F'
   $('val').value=number(p.value)
   $('cut').textContent=edits[p.id]===null?'接回':'断路'
  }
  draw();paint()
 }
 function number(s){
  const a=s.match(/^([\d.e+-]+)(meg|[kmunp])?$/i)
  return +a[1]*({meg:1e6,k:1e3,m:.001,u:1e-6,n:1e-9,p:1e-12}[a[2]?.toLowerCase()]||1)
 }
 const fmt=(n,v)=>n.startsWith('@')?(v*1000).toFixed(3)+' mA':v.toFixed(2)+' V'
 function draw(){
  const c=$('trace').getContext('2d')
  c.clearRect(0,0,640,240)
  if(!signals)return
  const a=signals[chosen],lo=Math.min(...a),hi=Math.max(...a)
  c.strokeStyle='#81e4ba';c.lineWidth=2;c.beginPath()
  a.forEach((v,j)=>c.lineTo(640*j/(f.n-1),139-(v-(hi+lo)/2)*170/(hi-lo||1)));c.stroke()
  c.fillStyle='#fff';c.font='24px monospace';c.fillText(fmt(chosen,lo)+' … '+fmt(chosen,hi),10,32)
 }
 function paint(){
  for(const {g,n,read,arrow} of items){
   const v=signals?.[n][i]
   read.textContent=signals?fmt(n,v):'—'
   if(arrow){
    arrow.style.visibility=signals&&Math.abs(v)>1e-9?'visible':'hidden'
    arrow.style.scale=v<0?'-1 1':'1 1'
    g.classList.toggle('reverse',v<0)
    g.classList.toggle('live',!!signals&&Math.abs(v)>1e-9&&!paused)
   }
  }
  $('cursor').style.left=signals?100*i/(f.n-1)+'%':'0%'
  $('time').value=i
  $('value').textContent=signals?fmt(chosen,signals[chosen][i])+'　'+((f.start+(f.stop-f.start)*i/(f.n-1))*1000).toFixed(3)+' ms':'—'
 }
 $('map').onclick=e=>{const a=e.target.closest('[data-pick]');if(a)choose(a.dataset.pick)}
 $('map').onkeydown=e=>{if(e.key==='Enter')e.target.closest('[data-pick]')?.dispatchEvent(new MouseEvent('click',{bubbles:true}))}
 $('probe').onchange=()=>choose(items[$('probe').selectedIndex].n)
 $('stage').onchange=()=>{stage=Object.keys(groups)[$('stage').selectedIndex];show()}
 $('key').onchange=()=>{k=+$('key').value;edits={};load(frames[k])}
 $('reset').onclick=()=>{edits={};load(frames[k])}
 function fit(){
  const svg=$('map').firstChild
  svg.style.zoom=scale*(svg.classList.contains('pair')?Math.max(.68,Math.min(1.25,($('map').clientWidth-8)/svg.width.baseVal.value,($('map').clientHeight-8)/svg.height.baseVal.value)):1)
 }
 $('layout').onchange=show
 window.addEventListener('resize',fit)
 $('zoom').oninput=()=>{scale=+$('zoom').value/100;fit()}
 $('pause').onclick=()=>{paused=!paused;$('pause').textContent=paused?'继续':'暂停';paint()}
 $('time').oninput=()=>{if(!paused)$('pause').click();i=+$('time').value;paint()}
 function edit(cut){
  const p=parts.find(p=>current(p.id)===chosen)
  if(cut&&edits[p.id]===null)delete edits[p.id]
  else{
   const v=+$('val').value
   if(!cut&&!(p.kind==='R'?v>=.01&&v<=1e9:v>=1e-13&&v<=.1))return $('msg').textContent='请输入有效的 SI 数值'
   edits[p.id]=cut?null:v
  }
  load(changed()?null:frames[k])
 }
 $('apply').onclick=()=>edit(false)
 $('cut').onclick=()=>edit(true)
 $('solve').onclick=async()=>{
  const token=version
  $('solve').disabled=true;$('msg').textContent='ngspice 正在重算…'
  try{
   const r=await fetch('/solve',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify([model,k,edits])})
   if(!r.ok)throw Error()
   const data=await r.json()
   if(token===version)load(data)
  }catch{if(token===version){$('msg').textContent='重算失败，请检查电路或稍后重试';$('solve').disabled=false}}
 }
 for(const id of ['deck','svg'])$(id).onclick=()=>{
  const a=document.createElement('a')
  const data=id==='deck'?source():$('map').innerHTML.replace('>','><style>'+document.querySelector('style').textContent+'</style>')
  a.download=model+'-'+k+'-'+stage+(id==='deck'?'.cir':'.svg')
  a.href=URL.createObjectURL(new Blob([data]));a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)
 }
 $('key').value=33;load(frames[33])
 setInterval(()=>{if(!paused&&f){i=(i+1)%f.n;paint()}},32)
}
