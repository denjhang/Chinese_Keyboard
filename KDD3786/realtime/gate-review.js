;(()=>{
 const el=id=>document.getElementById(id),d=gateTrace
 const win=el('gateWindow'),mic=el('gateMic'),node=el('gateNode')
 const names={mix:'两端平均',PLUCK:'K4 弹拨输出',MP:'R94 后',MG:'Q92 基极',MO:'Q92 集电极',MW:'W4 滑臂',LINPUT:'左功放输入',L:'左端差分',R:'右端差分'}
 Object.assign(names,{LIN:'QL1 基极',QL1_VBE:'QL1 基射电压',LE:'QL1 发射极',LLO:'QL4 基极',LB:'QL2 基极',LHI:'QL3 基极',LOUT:'左功放输出'})
 win.innerHTML=d.windows.map(([a,b],i)=>'<option value="'+i+'">'+(i+1)+' · '+(d.start+a/1000).toFixed(2)+'–'+(d.start+b/1000).toFixed(2)+' 秒</option>').join('')
 node.innerHTML=Object.entries(names).map(([k,v])=>'<option value="'+k+'">'+k+' · '+v+'</option>').join('')
 function draw(){
  const [a,b]=d.windows[+win.value],x=t=>64+796*(t-a)/(b-a)
  const y=db=>44+(12-Math.min(12,Math.max(-36,db)))*3
  let svg='<svg viewBox="0 0 880 330" width="100%" style="background:#101c26;border-radius:10px" font-size="14" fill="#dce6ed">'
  function label(u,v,text,c='#dce6ed'){svg+='<text x="'+u+'" y="'+v+'" fill="'+c+'">'+text+'</text>'}
  const cyan='#63e3d3',gold='#ffc16f'
  label(64,24,'录音 · 645 Hz',cyan);label(274,24,'电路 · '+node.value,gold)
  label(64,217,'C91 · ME 电压');label(274,217,'虚线 · CLK3')
  for(const [unit,values,py] of [[' dB',[12,0,-12,-24,-36],y],[' V',[0,3,6],v=>292-10*v]]){
   for(const n of values){
    label(5,py(n)+5,n+unit)
    svg+='<path stroke="#324351" d="M64 '+py(n)+'H860"/>'
   }
  }
  for(let t=a;t<=b;t+=100)label(x(t)-16,317,'+'+(t-a))
  label(5,317,'ms')
  for(const t of d.clk)if(t>=a&&t<b)svg+='<path stroke="#8195aa" stroke-dasharray="4 4" d="M'+x(t)+' 44V188 M'+x(t)+' 228V292"/>'
  for(const [key,color,py] of [[mic.value,cyan,y],[node.value,gold,y],['ME','#bbabff',v=>292-10*v]]){
   let path=''
   for(let t=a;t<b;t+=2)path+=(t===a?'M':'L')+x(t).toFixed(2)+' '+py(d.tracks[key][t/2-4]).toFixed(2)
   svg+='<path fill="none" stroke="'+color+'" stroke-width="2" d="'+path+'"/>'
  }
  el('gateGraph').innerHTML=svg+'</svg>'
  el('gateReadout').textContent='六段起伏中位数　录音 '+d.depth[mic.value]+' dB　电路 '+d.depth[node.value]+' dB　·　调制谱峰 '+d.freq[mic.value]+' / '+d.freq[node.value]+' Hz'
  const pair=i=>[mic.value,node.value].map(k=>d.colour[k][i].toFixed(2)).join(' / ')
  el('gateReadout').textContent+='　·　32 ms 窗，录音 / 电路的 H8 相对 H4 电平 '+pair(0)+' dB，电平差的周期调制幅度 '+pair(1)+' dB'
 }
 win.onchange=mic.onchange=node.onchange=draw
 draw()
 const metric=el('ampMetric')
 if(metric&&typeof ampColourStudy!=='undefined'){
  metric.onchange=()=>{
   const i=metric.selectedIndex,r=ampColourStudy
   const label=row=>row.id==='drawing'?'图纸基准':row.id==='omit'?(row.parameter==='right'?'去掉 CR2':'去掉 CR2、CL2'):
     row.id+' '+(row.parameter==='BF'?'BF ':'')+(row.actual*(row.parameter==='F'?1e12:1)).toFixed(2)+({F:' pF',ohm:' Ω',BF:''}[row.parameter])
   const body=r.rows.map((row,j)=>'<tr><td>'+label(row)+'</td><td>'+row.median[i].toFixed(2)+(j?' ('+row.improvedCount[i]+'/6)':'')+'</td><td>'+row.medianAbsError[i].toFixed(2)+'</td><td>'+row.dc.LOUT.toFixed(3)+'</td></tr>').join('')
   el('ampColourTable').innerHTML='<p>录音中位数 '+r.referenceMedian[i].toFixed(2)+' dB</p><table style="width:100%;text-align:left;font-variant-numeric:tabular-nums"><thead><tr><th>条件</th><th>模型 dB</th><th>绝对误差中位数 dB</th><th>LOUT 静态 V</th></tr></thead><tbody>'+body+'</tbody></table>'
  }
  metric.onchange()
 }
})()
