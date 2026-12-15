function workbench(){
 const parts=Object.values(CAD.parts),by=CAD.parts,wires=CAD.wires,root=$('surface'),v=$('viewport')
 const positions={M:[65,285],R:[2245,285],X:[1310,1100]},sizes={M:[2050,520],R:[2480,500],X:[2170,510]}
 const pos=(side,[x,y])=>[positions[side][0]+x,positions[side][1]+y]
 const center=p=>p.origin||p.pads.reduce((r,a)=>r.map((x,i)=>x+a[i]/p.pads.length),[0,0])
 const nets=[...new Set(parts.flatMap(p=>p.nets))].sort()
 const label={M:'旋律板 · 四竖推子',R:'节奏板 · K4 / K3 / K2 / K1',X:'外接插孔 · 电源 · 扬声器 · 37 键选频电阻'}
 let view=0,current=by.IC1,net='F1',cx=1230,cy=925,scale=1,flip=false,hidden=false,scene=null,drag=null,sheet=null
 const pins=n=>parts.flatMap(p=>p.nets.flatMap((s,i)=>s===n?[[p,i]]:[]))
 const paper=()=>$('wireLayout').value==='paper'
 const mounted=p=>paper()?{...p,nets:p.nets.map((n,i)=>CAD.supplyB.pins[p.id+'.'+(i+1)]||n)}:
  p.toneMount?{...p,...p.toneMount}:p.gateMount?{...p,...p.gateMount}:p.rearMount?{...p,...p.rearMount,backBody:true}:p.photoReference?{...p,origin:p.photoReference,referenceOnly:true}:p.photoFootprint?{...p,...p.photoFootprint,photo:true}:!p.photoOffset?p:{...p,pads:p.pads.map(([x,y])=>[x+p.photoOffset[0],y+p.photoOffset[1]])}
 const point=p=>view===0?p.at||[187+(Number(p.id.slice(2))-1)*57,p.id.startsWith('RK')?1760:1840]:pos(p.board,center(mounted(p)))
 const local=(x,y)=>'translate('+x+' '+y+')'
 function optionsFor(id,items){$(id).replaceChildren(...items.map(([v,t])=>new Option(t,v)))}
 optionsFor('blocks',['全部模块',...new Set(parts.map(p=>p.block))].map(s=>[s,s]))
 optionsFor('signals',nets.map(n=>[n,'网络 · '+n+' ('+pins(n).length+')']))
 function list(){
 optionsFor('partList',parts.filter(p=>!idx('blocks')||p.block===$('blocks').value).map(p=>[p.id,p.id+' · '+p.value]))
 }
 list()
 function choose(id,signal,zoom=false){
 current=by[id];net=signal||current.nets[0]
 if(idx('blocks')&&current.block!==$('blocks').value){$('blocks').selectedIndex=0;list()}
 refresh();if(zoom||view===4)locate()
 }
 $('blocks').onchange=()=>{list();choose($('partList').value,null,true)}
 $('partList').onchange=()=>choose($('partList').value,null,true)
 function selectNet(n){choose(current.nets.includes(n)?current.id:pins(n)[0][0].id,n)}
 $('signals').onchange=()=>selectNet($('signals').value)
 triggerReview($,CAD,(id,n)=>choose(id,n,true))
 matrixReview($,(id,n)=>choose(id,n,true))
 for(let i of [-1,1])$(i<0?'previous':'following').onclick=()=>{let a=$('partList');a.selectedIndex=(a.selectedIndex+i+a.length)%a.length;a.onchange()}
 function info(){
 $('partList').value=current.id;$('signals').value=net
 let p=current,n=net,t=p.id[0],labels={D:'AK',Q:'CBE',W:'1W2'}[t]||''
 let edit=/^[RC]/.test(t)&&p.value!=='待测'
 $('info').innerHTML='<span class=chip>'+p.block+'</span><h2>'+p.id+'　'+p.value+'</h2><small>'+label[p.board]+'<br>'+p.placement+'</small><p>'+p.note+'</p>'+
 (edit?'<input id=changeVal aria-label="元件值" value="'+p.value+'" style="width:88px"><button id=applyVal>改值</button>':'')+
 '<p>引脚　/　逻辑网络</p>'+p.nets.map((s,i)=>'<button class="pin '+(s===n?'on':'')+'" data-n="'+s+'"><span>'+(i+1)+' '+(labels[i]||'')+'</span><small style="color:inherit">'+p.padCheck[i]+'</small><span>'+s+'</span></button>').join('')+
 '<p>'+(mounted(p).referenceOnly?'实拍孔位未定位，板外单独列示。图 B 焊盘 ':'板内坐标 ')+mounted(p).pads.map(x=>x.join(',')).join(' · ')+'</p>'
 if(p.toneMount&&!paper())$('info').insertAdjacentHTML('beforeend','<p>实拍版 · '+(p.silkEvidence?.mark||p.id)+' · '+CAD.tonePhoto.rear+'<br>焊点像素 '+p.toneMount.rearPixels.join(' / ')+'</p>')
 if(p.gateMount&&!paper()){
  const g=CAD.gatePhoto
  $('info').insertAdjacentHTML('beforeend','<p>'+g.note+'</p><small>'+g.front+' / '+g.check+'<br>'+g.rear+' '+p.gateMount.rearPixels.join(' / ')+'</small>')
 }
 if(p.rearMount&&!paper()){
  const m=p.rearMount
  $('info').insertAdjacentHTML('beforeend','<p>'+m.note+'</p><small>'+[m,m.check].map(o=>o.file+' '+o.rearPixels.join(' / ')).join('<br>')+'</small>')
 }
 if(p.photoFootprint&&!paper())$('info').insertAdjacentHTML('beforeend','<p>实拍定位 · '+p.photoFootprint.note+'</p><small>'+CAD.rhythmPhoto.rear+' · 对应各脚原图像素<br>'+p.photoFootprint.rearPixels.join(' · ')+'<br>局部配准 RMS '+CAD.rhythmPhoto.rmsPx+' px</small>')
 if(p.id==='IC1'&&!paper())for(const j of CAD.jumpers.filter(j=>j.toneRearPixels))$('info').insertAdjacentHTML('beforeend','<p>'+j.id+' 背面候选焊点 '+j.toneRearPixels.join(' → ')+'，配准偏差 '+j.residualPx.join(' / ')+' px。'+j.confidence+'</p>')
 if(p.id==='IC3'&&!paper())for(const j of CAD.jumpers.filter(j=>j.rearPixels))$('info').insertAdjacentHTML('beforeend','<p>'+j.id+' 背面孔位 · '+j.rearPixels.map((pt,i)=>pt?pt.join(',')+'（差 '+j.residualPx[i]+' px）':'遮挡，待核').join(' → ')+'</p>')
 if(edit&&p.variants)for(const variant of p.variants){
  const button=document.createElement('button')
  button.textContent=variant.label+' · '+variant.value
  button.onclick=()=>{$('changeVal').value=variant.value;$('applyVal').click()}
  $('info').append(button)
 }
 if(edit)$('applyVal').onclick=()=>{
 let value=$('changeVal').value.trim()
 if(!/^[0-9]+([.][0-9]+)?[pnukM]?$/.test(value)||!(parseFloat(value)>0)){return alert('请输入正数，单位后缀可用 p、n、u、k、M')}
 p.value=value;p.params[t==="R"?"ohm":"F"]=circuit.value(p.id);refresh();resound()
 }
 $('info').insertAdjacentHTML('beforeend','<details><summary>仿真参数 · SI 单位</summary><p>'+p.params.source+'</p>'+Object.entries(p.params).filter(([k,x])=>typeof x==='number').map(([k,x])=>'<label style="display:block">'+k+' <input style="width:112px" type=number step=any data-param="'+k+'" value="'+x+'"></label>').join('')+'</details>')
 for(let input of $('info').querySelectorAll('[data-param]'))input.onchange=()=>{let k=input.dataset.param;if(input.valueAsNumber>0)p.params[k]=input.valueAsNumber;else input.value=p.params[k]}
 let wire=wires.find(a=>a.net===n)
 $('linkBox').innerHTML=wire?'<p><b>'+n+' · '+wire.label+'</b><br>'+wire.confidence+'<br>M '+wire.M+' ↔ R '+wire.R+'</p><select id=wireMap>'+wires.map((w,i)=>'<option value="'+i+'" '+(wire===w?'selected':'')+'>'+w.label+' · 照片 '+w.ref+'</option>').join('')+'</select><button id=disconnect>'+(circuit.open.has(n)?'接通':'断开')+'</button>':''
 if(wire){
 $('linkBox').insertAdjacentHTML('beforeend','<p>图 B 孔位 M '+wire.diagramM+' ↔ R '+wire.diagramR+'</p>'+(wire.observations||[]).map(o=>'<small>'+o.file+' · '+o.frame.join('×')+' · M '+o.M+' · R '+(o.R||'遮挡')+'</small><br>').join(''))
 $('disconnect').onclick=()=>{if(circuit.open.has(n))circuit.open.delete(n);else circuit.open.add(n);refresh();resound()}
 $('wireMap').onchange=()=>selectNet(wires[val('wireMap')].net)
 }
 if(p.id==='IC1'||p.id==='IC3')$('info').insertAdjacentHTML('beforeend','<details><summary>元件面短跨线 · 原照片像素</summary>'+CAD.jumpers.filter(j=>j.ref.includes(p.id==='IC1'?'右侧':'左侧')).map(j=>'<p>'+j.id+' · '+j.ref+'<br>'+j.pixels[0]+' → '+j.pixels.at(-1)+'<br>'+j.confidence+'</p>').join('')+'</details>')
 $('peers').innerHTML='<b>'+n+' · 同网端子</b><p>'+pins(n).map(([a,i])=>'<button data-peer="'+a.id+'">'+a.id+'.'+(i+1)+'</button>').join('')+'</p>'+CAD.external.filter(a=>a.net===n).map(a=>{
 const detail=paper()||!a.photoEnd?a.end+' · 推断':a.photoEnd+' · '+a.note+'<br>'+a.observations.map(o=>o.file+' '+o.frame.join('×')+' → '+o.pad).join('<br>')
 return '<p>'+a.source+'.'+a.pin+' ↔ '+a.board+' '+detail+'</p>'
 }).join('')
 for(const j of CAD.paperJumpers)if(n===j.net)$('peers').insertAdjacentHTML('beforeend','<p>'+j.id+' · '+j.pins.join(' ↔ ')+'<br>'+j.ref+'</p>')
 if(!paper())for(const r of [...CAD.tonePhoto.routes,...CAD.rhythmPhoto.routes,...CAD.gatePhoto.routes])if(r.net===n)$('peers').insertAdjacentHTML('beforeend','<p>实拍候选 · '+r.pins.join(' ↔ ')+'</p>')
 for(const board of ['M','R']){
  const routes=CAD.foilRoutes.filter(r=>r.board===board&&r.net===n)
  if(!routes.length)continue
  const seen=new Set(routes.flatMap(r=>r.pins))
  const shared=CAD.sharedPads.filter(([a])=>seen.has(a))
  for(const [,pin] of shared)seen.add(pin)
  const missing=pins(n).filter(([a])=>a.board===board).map(([a,i])=>a.id+'.'+(i+1)).filter(k=>!seen.has(k))
  $('peers').insertAdjacentHTML('beforeend','<details><summary>图 B · '+board+' 板已描 '+routes.length+' 段'+(missing.length?' · 尚缺 '+missing.length+' 端':'')+'</summary>'+
   routes.map(r=>'<p>'+r.pins.join(' ↔ ')+'</p>').join('')+
   shared.map(([a,b])=>'<p>'+a+' 与 '+b+' 共用焊盘 · CL2 装配待核</p>').join('')+
   (missing.length?'<p>未描端子 '+missing.join('、')+'</p>':'')+
   (board==='R'&&!paper()?'<p>切换到图 B 孔位可查看这些铜箔。</p>':'')+'<small>按焊盘统计，未实测导通。</small></details>')
 }
 $('legend').textContent=([1,2,3].includes(view)?(paper()?'图 B 孔位 · ':'实拍估位 · B 图底纹 · '):'')+p.id+' · '+n+'  /  '+(circuit.open.has(n)?'已断开':pins(n).length+' 端子')
 }
 function resound(){sync();liveCircuit.rebuild()}
 const linkIds=[...Object.values(by.K4.seriesLinks),'MELODY']
 for(const id of linkIds)$('cut'+id).onclick=()=>{
  if(circuit.open.has(id))circuit.open.delete(id);else circuit.open.add(id)
  refresh();resound()
 }
 $('undoCuts').onclick=()=>{circuit.open.clear();refresh();resound()}
 document.querySelector('#bench aside').onclick=e=>{let {n,peer}=e.target.closest('button')?.dataset||{};if(n)selectNet(n);if(peer)choose(peer,net,true)}
 const path=(d,s,w=3,extra='')=>'<path d="'+d+'" fill="none" stroke="'+s+'" stroke-width="'+w+'" '+extra+'/>'
 const text=(x,y,t,size=22,c='#f6e8c8')=>'<text x="'+x+'" y="'+y+'" font-size="'+size+'" fill="'+c+'" text-anchor="middle" transform="'+(flip?'translate('+(2*x)+' 0) scale(-1 1)':'')+'">'+t+'</text>'
 const circle=(x,y,r,c)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+c+'"/>'
 const copperShape=s=>copper[s].map(r=>'M'+r.join(' ')+'Z').join('')
 function shape(p){
 let [x,y]=center(p),t=p.id[0],w=46,h=25,col='#e2c090',ang=0
 if(p.id.startsWith('IC')){w=86;h=162;col='#242733';if(p.id==='IC2'){w=150;h=81}}
 else if(t==='Q'||p.id.startsWith('LED')){w=h=37;col=p.id.startsWith('L')?(p.id==='LED1'?'#49c485':'#dc4b44'):'#171d23'}
 else if(t==='K'){w=['',120,133,460,460][p.id[1]];h=112;col='#bfc6c4'}
 else if(t==='W'){w=65;h=p.id==='W5'?55:354;col='#bfc6c4'}
 else if(p.id.startsWith('SP')){w=h=190;col='#2f373b'}
 else if(t==='C'){w=34;h=p.value.endsWith('u')?34:22;col=p.value.endsWith('u')?'#3885b1':'#b15339'}
 else if(t==='D'){col='#262e38';w=38;h=18}
 else if(t==='S'){w=23;h=36;col='#ebe9dd'}
 else if(t==='T'||t==='B'){w=150;h=77;col='#897c67'}
 if(p.pads.length===2&&!['T','B','S'].includes(t)){
 let [[a,b],[c,d]]=p.pads;ang=Math.atan2(d-b,c-a)
 w=Math.min(w,Math.max(16,Math.hypot(d-b,c-a)*.69))
 }
 if(p.backBody)w=p.bodyLength
 if(p.photo&&p.id==='K3')w=399
 if(p.referenceOnly){w=38;ang=0}
 return {x,y,t,w,h,col,ang}
 }
 function board(s){
 let [w,h]=sizes[s]
 let out='<g transform="'+local(...positions[s])+'"><rect width="'+w+'" height="'+h+'" rx="17" fill="#16493f" stroke="#71a786" stroke-width="5"/>'
 if(flip&&copper[s])out+='<path d="'+copperShape(s)+'" fill-rule="evenodd" fill="#b7864d"/>'
 if(flip&&s==='R'&&!paper()){
  const [u,v,m,n]=CAD.tonePhoto.mask
  out+='<rect x="'+u+'" y="'+v+'" width="'+(m-u)+'" height="'+(n-v)+'" fill="#16493f"/>'
  const {mask:[a,b,c,d],via}=CAD.rhythmPhoto
  out+='<rect x="'+a+'" y="'+b+'" width="'+(c-a)+'" height="'+(d-b)+'" fill="#16493f"/><g data-id="K3"><title>'+via.note+'</title>'+circle(...via.xy,7,'#dbb177')+circle(...via.xy,4,'#677376')+'</g>'
 }
 if(flip&&s==='M'&&!paper()){
  const [a,b,c,d]=CAD.gatePhoto.mask
  out+='<rect x="'+a+'" y="'+b+'" width="'+(c-a)+'" height="'+(d-b)+'" fill="#16493f"/>'
 }
 const routes=CAD.foilRoutes.filter(r=>r.board===s&&((s==='M'&&!r.supplyB&&!r.pins.some(k=>by[k.split('.')[0]]?.gateMount))||paper()))
 if(s==='M'&&!paper())routes.push(...CAD.gatePhoto.routes)
 if(s==='R'&&!paper())routes.push(...CAD.tonePhoto.routes,...CAD.rhythmPhoto.routes)
 if(flip)for(const r of routes)out+='<g data-net="'+r.net+'"><title>'+r.net+' · '+r.pins.join(' ↔ ')+' · '+r.source+'</title>'+path('M'+r.points.join(' '),r.net===net?'#4ceef7':r.supplyB?'#e690cc':'#d3a35f',r.net===net?8:5,'stroke-linejoin="round"')+'</g>'
 if(flip&&s==='M')for(const w of wires)if(['TEMPO','VIB','G'].includes(w.net)){
  const [u,v]=w.diagramM
  out+='<g data-net="'+w.net+'"><title>图 B 出线孔 · '+w.net+' · 照片落点待核</title>'+circle(u,v,12,net===w.net?'#39ffff':'#daa957')+circle(u,v,4,'#16272a')+'</g>'
 }
 out+=text(w/2,-14,label[s],28)
 let nodes=[]
 for(let original of parts.filter(a=>a.board===s)){let p=mounted(original)
 const empty=CAD.ampOmissions[$('boardAmp').value].includes(p.id)
 if(empty&&p.id==='CL2')continue
 let {x,y,t,w,h,col,ang}=shape(p),hl=current===original
 if(p.referenceOnly){
  out+='<g data-id="'+p.id+'"><title>实拍位置待核 · 请切换图 B 查看焊盘</title><rect x="'+(x-34)+'" y="'+(y-21)+'" width="68" height="42" rx="5" fill="#433722" stroke="'+(hl?'#fff':'#d3ab64')+'"/>'+text(x,y+6,p.id,18,'#ffd48c')+'</g>'
  if(p.id==='C52')out+=text(x,y-30,'仅图纸 · 实拍孔位待核',17,'#ffd48c')
  continue
 }
 if(p.photo&&p.extra)for(const {xy:[a,b],net:n} of p.extra){
  out+='<g data-id="K3" '+(n?'data-net="'+n+'"':'')+'><title>'+(n?'S1 同铜片候选':'未见焊锡')+'</title>'+circle(a,b,9,n===net?'#39ffff':'#bc8c51')+circle(a,b,5,n?'#c7c9c4':'#17212a')+'</g>'
 }
 out+='<g data-id="'+p.id+'"><title>'+p.id+' '+p.value+'</title>'
 p.pads.forEach(([u,b],i)=>{
 if(p.unverifiedPads?.includes(i+1))return
 if(p.backBody&&flip&&!hidden)out+=path('M'+u+' '+b+'L'+u+' '+y+'L'+x+' '+y,'#c8cdd1',4)
 if(!p.backBody&&!empty&&!hidden&&!flip&&!p.lands&&!p.terminalLands)out+=path('M'+x+' '+y+'L'+u+' '+b,'#a1aaa6',3)
 if(p.nets[i]===net)nodes.push([u,b])
 })
 if(empty)out+=text(x,y-15,p.id+' 空孔',13,'#ffd363')
 if(!empty&&!hidden&&(p.backBody?flip:!flip)){
 out+='<g transform="'+local(x,y)+' rotate('+ang*180/Math.PI+')"><rect x="'+(-w/2)+'" y="'+(-h/2)+'" width="'+w+'" height="'+h+'" rx="6" fill="'+col+'" stroke="#121919" stroke-width="2"/>'
 if(t==='K'||t==='W')out+='<rect x="'+(-w*.39)+'" y="'+(-h*.37)+'" width="'+(.78*w)+'" height="'+(.74*h)+'" fill="#1d2327"/>'
 if(p.id==='K4')out+='<rect x="'+(p.pads[idx('tone')][0]-x-12)+'" y="-28" width="24" height="56" rx="3" fill="#f4db9a"/>'
 if(p.id==='K2')out+='<rect x="'+(p.pads[1+idx('mode')][0]-x-12)+'" y="-19" width="24" height="38" rx="3" fill="#f4db9a"/>'
 if(p.id==='K3')out+='<rect x="'+(p.detents[idx('styleSel')]-x-12)+'" y="-28" width="24" height="56" rx="3" fill="#f4db9a"/>'
 if(p.id.startsWith('IC'))out+=circle((p.pads[0][0]-x)*.76,(p.pads[0][1]-y)*.82,5,'#d9d1b8')
 if(p.backBody)['#267448','#723c21','#161616','#d6ac50'].forEach((color,i)=>out+=path('M'+(-18+12*i)+' -12v24',color,5))
 else if(t==='R')out+=path('M-10 -10v20 M-3 -10v20 M4 -10v20','#9c412b',3)
 if(t==='D')out+=path('M9 -8v16','white',4)
 out+='</g>'+text(x,y-h/2-6,p.id,13,hl?'#ffd363':'#e3f2e5')
 }
 for(let i=0;i<p.pads.length;i++){
 if(p.backBody){if(flip)out+='<g data-net="'+p.nets[i]+'">'+circle(...p.pads[i],9,p.nets[i]===net?'#39ffff':'#c5c9c8')+'</g>';continue}
 if(p.id==='CL2')continue
 let [a,b]=p.pads[i]
 if(p.terminalLands){
  const [w,h]=p.terminalLands[i],unknown=p.unverifiedPads.includes(i+1)
  if(hidden||flip)out+='<g '+(unknown?'':'data-net="'+p.nets[i]+'"')+'><title>'+p.note+'</title><rect x="'+(a-w/2)+'" y="'+(b-h/2)+'" width="'+w+'" height="'+h+'" fill="'+(unknown?'#917558':p.nets[i]===net?'#39ffff':'#daa957')+'"/><rect x="'+(a-w*.24)+'" y="'+(b-h*.13)+'" width="'+w*.48+'" height="'+h*.26+'" fill="#1c2526"/></g>'
  continue
 }
 if(p.lands){
  if(hidden||flip){
   const [l,d]=p.lands[i]
   out+='<rect data-net="'+p.nets[i]+'" x="'+(a-l/2)+'" y="'+(b-d/2)+'" width="'+l+'" height="'+d+'" fill="'+(p.nets[i]===net?'#39ffff':'#daa957')+'"/>'
   if(p.photo)out+=circle(a,b,7,'#b9c4cc')
  }
  continue
 }
 out+='<g data-net="'+p.nets[i]+'">'+circle(a,b,8,p.nets[i]===net?'#39ffff':'#e1bd73')+circle(a,b,3,'#1c2526')+'</g>'
 }
 if(p.id==='K2'&&(hidden||flip)){
  for(const [i,j,positions] of p.contacts)if(positions.includes(idx('mode')))out+=path('M'+p.pads[i]+'L'+p.pads[j],'#f7f5dd',8,'pointer-events="none"')
 }
 if(p.id==='K3'&&p.photo&&hidden&&!flip){
  for(const [i,j,positions] of p.contacts)if(positions.includes(idx('styleSel')))out+=path('M'+p.pads[i]+'L'+(j===8&&idx('styleSel')===2?p.extra[4].xy:p.pads[j]),'#f7f5dd',6,'pointer-events="none"')
 }
 if((p.id==='K4'||p.id==='K3'&&!p.photo)&&(hidden||flip)){
  const detent=idx(p.id==='K3'?'styleSel':'tone'),a=p.detents?.[detent]??p.pads[detent][0]
  for(const [i,j,positions] of p.contacts)if(positions.includes(detent))out+=path('M'+a+' '+p.pads[i][1]+'V'+p.pads[j][1],'#f7f5dd',8,'pointer-events="none"')
 }
 out+='</g>'
 }
 if(flip&&view===1&&nodes.length>1&&!routes.some(r=>r.net===net))out+=path('M'+nodes.sort((a,b)=>a[0]-b[0]).join(' '),'#4ceef7',3,'stroke-dasharray="11 8" pointer-events="none"')
 if(view!==3&&current.board===s){let {x,y,w,h}=shape(mounted(current));out+='<rect x="'+(x-w/2-12)+'" y="'+(y-h/2-12)+'" width="'+(w+24)+'" height="'+(h+24)+'" rx="9" fill="none" stroke="#ffb441" stroke-width="6" pointer-events="none"/>'}
 return out+'</g>'
 }
 function cabling(){
 if(!flip&&paper())return CAD.paperJumpers.filter(j=>!circuit.open.has(j.id)).map(j=>'<g data-net="'+j.net+'"><title>'+j.id+' · '+j.net+' · '+j.ref+'</title>'+path('M'+j.points.map(([x,y])=>pos('R',[x,y])).join(' '),j.net===net?'#39ffff':j.color,6,'stroke-dasharray="14 6"')+'</g>').join('')
 if(!flip&&!hidden)return CAD.jumpers.map(j=>'<g data-id="'+(j.ref.includes('右侧')?'IC1':'IC3')+'"><title>'+j.id+' · '+j.ref+' · 端点估位</title>'+path('M'+j.points.map(([x,y])=>pos('R',[x,y])).join(' '),'#141e19',11)+path('M'+j.points.map(([x,y])=>pos('R',[x,y])).join(' '),j.color,7)+'</g>').join('')
 let out=''
 if(!flip)return out
 if(view===1){
 for(const j of (paper()?CAD.paperJumpers:CAD.jumpers))for(let pt of [j.points[0],j.points.at(-1)]){
 if(j.rearPixels&&j.rearPixels[1]===null&&pt===j.points.at(-1))continue
 const [x,y]=pos('R',pt)
 out+='<g '+(paper()?'data-net="'+j.net+'"':'')+'><title>'+j.id+' · '+j.ref+'</title>'+circle(x,y,8,j.net===net?'#39ffff':'#a4bac3')+circle(x,y,3,'#20373e')+'</g>'
 }
 }
 if(view===1)for(let a of CAD.external){
 let [x,y]=pos(a.board,paper()?a.end:a.photoEnd||a.end),[u,b]=pos('X',a.X)
 const leadColor=(!paper()&&a.photoColor)||a.color
 let d='M'+x+' '+y+' C'+x+' '+(y+210)+' '+u+' '+(b-250)+' '+u+' '+b
 out+='<g data-net="'+a.net+'" opacity="'+(a.net===net?1:.48)+'"><title>'+a.source+' · '+a.net+'</title>'+path(d,a.net===net?'#62fcff':leadColor,a.net===net?8:4)+circle(x,y,9,leadColor)+'</g>'
 }
 for(let [i,w] of [...wires].sort((a,b)=>Number(a.net===net)-Number(b.net===net)).entries()){
 let [x,y]=pos('M',paper()?w.diagramM:w.M),[u,b]=pos('R',paper()?w.diagramR:w.R),h=w.bend,broken=circuit.open.has(w.net)
 let d='M'+x+' '+y+' C'+x+' '+h+' '+u+' '+h+' '+u+' '+b
 out+='<g data-net="'+w.net+'"><title>'+w.net+' · '+w.label+'</title>'+path(d,w.net===net?'#fff3ad':'#0c1317',w.net===net?18:12)+path(d,w.color,8,broken?'stroke-dasharray="12 18"':'')+circle(x,y,12,w.color)+circle(u,b,12,w.color)+ (w.net===net?text((x+u)/2,(y+b+6*h)/8-17,w.label+' · '+w.net,34):'')+'</g>'
 }
 return out
 }
 function refresh(){
 const cuts=linkIds.filter(id=>circuit.open.has(id))
 $('cutState').textContent=cuts.length?cuts.join('、')+' 已断开':'全部接通'
 for(const id of linkIds)$('cut'+id).textContent=(circuit.open.has(id)?'接通 ':'断开 ')+id
 info()
 if(view===2){scene?.select(current,net,hidden);return}
 if(view===4||view===0)sheet=netSheet(parts,current,net,view===0)
 let content=(view===4||view===0)?sheet.svg:board('M')+board('R')+(view===1?board('X'):'')+cabling()
 root.innerHTML='<svg xmlns="http://www.w3.org/2000/svg" style="font-family:Arial,sans-serif"><g '+(flip&&view?'transform="translate(4790 0) scale(-1 1)"':'')+'>'+content+'</g></svg>'
 paint()
 }
 function paint(){
 if(view===2)return
 let w=v.clientWidth/scale,h=v.clientHeight/scale
 root.firstChild?.setAttribute('viewBox',[cx-w/2,cy-h/2,w,h].join(' '))
 }
 function locate(){
 if(view===2){scene?.focus(current);return}
 if(view===4||view===0){[cx,cy]=sheet.focus;scale=Math.min(v.clientWidth/650,v.clientHeight/475)/sheet.scale;paint();return}
 ;[cx,cy]=point(current);if(flip&&view)cx=4790-cx
 scale=Math.max(.6,v.clientWidth/(view?540:800));paint()
 }
 function fit(){
 if(view===2){scene?.reset();return}
 cx=view===3?3180:view===1?2395:1230;cy=view===3?535:view===1?815:990
 scale=Math.min(v.clientWidth/(view===3?3340:view===1?4900:2640),v.clientHeight/(view===3?1160:view===1?1720:2110));paint()
 }
 function switchView(i){
 scene?.dispose();scene=null;view=i;flip=i===3;if(i===3&&!wires.some(w=>w.net===net)){net='V9';current=by.K1};root.replaceChildren()
 Array.from($('views').children).forEach((b,k)=>b.classList.toggle('on',k===i))
 $('backside').disabled=!i||i===4||i===3;$('hideParts').disabled=!i||i===4||i===3;$('saveSvg').disabled=i===2
 $('help').textContent=i===2?'拖动旋转 · 右键平移 · 滚轮缩放 · 点选器件或跨板线':'拖动平移 · 滚轮缩放 · 双击定位 · 青色为同网端子 · 橙框为所选元件'
 if(i===2){
 try{scene=assembly3D(root,{parts,positions,sizes,pos,shape,wires,choose,selectNet,paper:paper(),omitted:CAD.ampOmissions[$('boardAmp').value]})}
 catch(err){root.textContent='WebGL 初始化失败，请使用支持 WebGL 的浏览器。'+err.message}
 }
 refresh();fit()
 }
 Array.from($('views').children).forEach((b,i)=>b.onclick=()=>switchView(i))
 $('wireLayout').onchange=()=>{if(view===2)switchView(2);else refresh()}
 $('boardAmp').onchange=()=>{
  if($('ampBuild'))$('ampBuild').value=$('boardAmp').value
  if(view===2)switchView(2)
  else if(view===1||view===3)refresh()
 }
 for(const id of ['mode','tone','styleSel'])$(id).addEventListener('input',()=>{if(view===1||view===2||view===3)refresh()})
 $('fit').onclick=fit;$('find').onclick=locate
 $('backside').onclick=()=>{if(scene)return scene.flip();flip=!flip;cx=4790-cx;refresh()}
 $('hideParts').onclick=()=>{hidden=!hidden;$('hideParts').textContent=hidden?'显示器件':'隐藏器件';refresh()}
 root.onwheel=e=>{
 if(view===2)return
 e.preventDefault();let r=v.getBoundingClientRect(),s=Math.min(7,Math.max(.08,scale*Math.exp(-e.deltaY*.0015)))
 cx+=(e.clientX-r.left-r.width/2)*(1/scale-1/s);cy+=(e.clientY-r.top-r.height/2)*(1/scale-1/s);scale=s;paint()
 }
 root.onpointerdown=e=>{if(view===2)return;root.setPointerCapture(e.pointerId);drag=[e.clientX,e.clientY,cx,cy,e.target]}
 root.onpointermove=e=>{if(!drag)return;cx=drag[2]+(drag[0]-e.clientX)/scale;cy=drag[3]+(drag[1]-e.clientY)/scale;paint()}
 root.onpointerup=e=>{
 if(!drag)return;let [x,y,,,t]=drag;drag=null
 if(Math.hypot(e.clientX-x,e.clientY-y)>4)return
 let id=t.closest('[data-id]')?.dataset.id,n=t.closest('[data-net]')?.dataset.net
 if(id)choose(id,n);else if(n)selectNet(n)
 }
 root.onpointercancel=()=>drag=null
 root.ondblclick=locate
 function save(name,body){let a=document.createElement('a');a.download=name;a.href=URL.createObjectURL(new Blob([body]));a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000)}
 $('saveCAD').onclick=()=>save('KDD3786.json',JSON.stringify({...CAD,ampBuild:$('boardAmp').value,copper,open:[...circuit.open]},null,2))
 $('saveSvg').onclick=()=>{let svg=root.firstChild.cloneNode(true);svg.setAttribute('viewBox',view===3||view===1?'-30 -30 4850 1700':'-30 -30 2620 2100');save('KDD3786.svg',svg.outerHTML)}
 new ResizeObserver(()=>{if(v.clientWidth){if(!root.firstChild)switchView(0);else if(!scene)paint()}}).observe(v)
}
workbench()
