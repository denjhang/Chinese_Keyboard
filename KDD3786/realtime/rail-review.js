;(()=>{
 const el=id=>document.getElementById(id),sel=el('railCase')
 const labels=['基准','隔离 C103','加强滤波','隔离 C103 + 加强滤波','隔离 C21','隔离 C21、C103','隔离 C21 + 加强滤波','隔离 C21、C103 + 加强滤波','隔离 C93']
 const keys=['base','mixCut','stiff','mixCutStiff','vibCut','vibCutMixCut','vibCutStiff','vibCutMixCutStiff','organCut']
 sel.innerHTML=keys.map((key,i)=>'<option value="'+key+'">'+labels[i]+'</option>').join('')
 function draw(){
  const item=railStudy[sel.value||'base']
  const ref=item.ngspice
  let body=''
  for(const [name,r] of [['WASM',item.wasm],['ngspice',ref]]){
   if(!r)continue
   const values=[r.upper_pct,r.lower_pct,r.QL3_pct,r.QL4_pct,r.QL3_upper_overlap_pct,r.L_rms_V,r.R_rms_V,r.L.CLK3.amplitude_dB,r.spectra.MO.H8_H4_dB,r.spectra.L.H8_H4_dB]
   body+='<tr><th>'+name+'</th>'+values.map(x=>'<td style="padding:6px;text-align:right">'+x.toFixed(3)+'</td>').join('')+'</tr>'
  }
  el('railMetrics').innerHTML='<table style="width:100%;white-space:nowrap"><tr><th>引擎</th><th>近 V9 %</th><th>近地 %</th><th>QL3 %</th><th>QL4 %</th><th>近 V9 且 QL3 %</th><th>左 V RMS</th><th>右 V RMS</th><th>左 CLK3 dB</th></tr>'+body+'</table>'
  el('railStatus').textContent=ref?'两引擎各自起振，未进行相位对齐。':'该组尚无完整 ngspice 对照数据。'
  const v=(ref&&el('railReference').checked?ref:item.wasm).trace_mV
  el('railReference').disabled=!ref
  const x=i=>52+800*i/575
  let svg='<svg viewBox="0 0 880 300" width="100%" style="background:#101c26;border-radius:10px" font-size="13" fill="#cbdbe6">'
  for(const [level,y] of [['9 V',28],['0 V',136],['1 V',180],['0 V',191],['−8 V',279]]){
   svg+='<path d="M52 '+y+' H852" stroke="#415465"/><text x="4" y="'+(y+4)+'">'+level+'</text>'
  }
  for(let i=0;i<576;i+=96)svg+='<text x="'+x(i)+'" y="296">'+(100+(i+1)/48).toFixed(2)+' ms</text>'
  for(const [key,offset,scale,color] of [['rail',136,12,'#ffc16f'],['out',136,12,'#63e3d3'],['bc3',191,11,'#63e3d3'],['cb4',191,11,'#ffc16f']]){
   const d=v[key].map((a,i)=>(i?'L':'M')+x(i).toFixed(1)+' '+(offset-a*scale/1000).toFixed(1)).join('')
   svg+='<path d="'+d+'" stroke="'+color+'" fill="none" stroke-width="1.4"/>'
  }
  svg+='<text x="52" y="17" fill="#63e3d3">LOUT</text><text x="155" y="17" fill="#ffc16f">V9</text><text x="52" y="161" fill="#63e3d3">QL3 基极 − 集电极</text><text x="276" y="161" fill="#ffc16f">QL4 集电极 − 基极</text>'
  el('railPlot').innerHTML=svg+'</svg>'
 }
 sel.onchange=el('railReference').onchange=draw
 draw()
})()
