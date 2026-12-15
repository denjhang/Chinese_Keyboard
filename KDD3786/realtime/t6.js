;(()=>{
 const el=k=>document.getElementById(k),sel=el('t6Case')
 function draw(){
  const r=t6Report.rows[sel.value]
  const labels={F4:'IC1 F4',F8:'IC1 F8',I28:'R28 → T6',I30:'R30 → T6',T6:'T6 汇合点',PLUCK:'K4 输出',I94:'R94 → MP',MP:'C92 输入',MG:'Q92 基极',MO:'Q92 集电极',LINPUT:'左功放输入',L:'左端差分',PaL:'左估算声压',PaMix:'平均声压',mic:'实机平均录音'}
  let s='<table style="white-space:nowrap;width:100%"><tr><th>观察点</th><th>H4 电平</th><th>H8/H4 dB</th><th>H12/H4 dB</th><th>H4 深度 dB</th></tr>'
  for(const [key,title] of Object.entries(labels)){
   const a=key==='mic'?t6Report.reference.mix:r[key]
   const unit=key==='mic'?'dBFS':key.startsWith('Pa')?'dB re 1 Pa':key.startsWith('I')?'dB re 1 A':'dB re 1 V'
   s+='<tr><th style="text-align:left">'+title+'</th><td style="text-align:right">'+a.H4_dB.toFixed(2)+' '+unit+'</td>'+[a.H8_H4_dB,a.H12_H4_dB,a.depth_dB].map((n,i)=>'<td style="padding:4px 8px;text-align:right;color:'+(i?'#84dbcd':'#ffc16f')+'">'+n.toFixed(2)+'</td>').join('')+'</tr>'
  }
  el('t6Table').innerHTML=s+'</table>'
  el('t6Note').textContent='T6 与 PLUCK 合并核算的电流残差峰值 '+(r.kcl_peak_A*1e9).toFixed(3)+' nA，已计入断开触点及数值对地电导。'
 }
 sel.onchange=draw
 draw()
})()
