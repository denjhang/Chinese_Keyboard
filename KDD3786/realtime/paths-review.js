;(()=>{
 const el=id=>document.getElementById(id),selector=el('pathsNode')
 function draw(){
  const node=selector.value
  const body=Object.entries(organPathsStudy.runs).map(([tag,r])=>{
   const y=r[node],labels=[]
   if(/vibCut/i.test(tag))labels.push('隔离 C21')
   if(/mixCut/i.test(tag))labels.push('隔离 C103')
   if(/stiff/i.test(tag))labels.push('加强滤波')
   if(tag==='organCut')labels.push('隔离 C93')
   const cols=[r.V9_ripple_mV,r.V8_ripple_mV,y.level_dB,y.VIB.amplitude_dB,y.CLK3.amplitude_dB,y.extra_CLK3_R2,r.near_rail_pct]
   return '<tr><th style="text-align:left">'+(labels.join(' + ')||'基准')+'</th>'+cols.map((v,i)=>'<td style="text-align:right;padding:5px 9px;color:'+(i===4?'#ffc16f':'#84dbcd')+'">'+v.toFixed(3)+'</td>').join('')+'</tr>'
  }).join('')
  el('pathsTable').innerHTML='<table style="white-space:nowrap;width:100%"><thead><tr><th>条件</th><th>V9 mV</th><th>V8 mV</th><th>'+(node==='gain'?'比值 dB':'峰值 dB re 1 V')+'</th><th>VIB dB</th><th>CLK3 dB</th><th>ΔR²</th><th title="LOUT 距地或 V9 小于 0.5 V 的稳态采样比例">左端近轨 %</th></tr></thead><tbody>'+body+'</tbody></table>'
 }
 selector.onchange=draw
 draw()
})()
