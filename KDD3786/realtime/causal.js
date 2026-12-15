;(()=>{
 const el=id=>document.getElementById(id),selector=el('causalNode')
 const names={base:'基准',tempo:'W3 调至 25%',vib:'W5 调至 25%',isolate:'C21 降至 1 pF',switch:'K2 另一档'}
 function draw(){
  const node=selector.value
  const body=Object.entries(organCausal.runs).map(([tag,r])=>{
   const y=r[node]
   const vals=[r.rates_Hz.VIB,r.rates_Hz.CLK3,r.ME_span_V,y.depth_dB,y.VIB.cv_R2,y.CLK3.cv_R2,y.both.cv_R2]
   return '<tr><th>'+names[tag]+'</th>'+vals.map((v,i)=>'<td style="text-align:right;padding:5px 10px;color:'+(i===3?'#ffc16f':'#84dbcd')+'">'+v.toFixed(i<2?2:3)+'</td>').join('')+'</tr>'
  }).join('')
  el('causalTable').innerHTML='<table style="white-space:nowrap;width:100%"><thead><tr><th>单项改动</th><th>VIB Hz</th><th>CLK3 Hz</th><th>ME 摆幅 V</th><th>深度 dB</th><th>VIB R²</th><th>CLK3 R²</th><th>联合 R²</th></tr></thead><tbody>'+body+'</tbody></table>'
  const d=organCausal.recording
  el('causalText').textContent='实机录音同窗深度　左 '+d.micL.depth_dB.toFixed(2)+' dB · 右 '+d.micR.depth_dB.toFixed(2)+' dB · 平均信号 '+d.mix.depth_dB.toFixed(2)+' dB。录音包含扬声器及拾音环境，电路列测量端电压。C21 隔离后，ME 摆幅明显缩小，左端仍有跟随 CLK3 的起伏。'
 }
 selector.onchange=draw
 draw()
})()
