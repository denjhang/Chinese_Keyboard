;(()=>{
 const el=k=>document.getElementById(k),sel=el('partialChannel')
 function draw(){
  const channel=sel.value,mode=el('partialMode').value
  let html='<table style="width:100%;white-space:nowrap"><tr><th>条件</th><th>近 V9 %</th><th>混音点 H8/H4 dB</th><th>H8/H4 dB</th><th>H12/H4 dB</th><th>相位集中度</th><th>H4 深度 dB</th></tr>'
  for(const [key,v] of [['mic',railHarmonics.mic],...Object.entries(mode==='resistor'?railHarmonics.rows:railHarmonics.air)]){
   const x=v[channel+(key!=='mic'&&mode==='volts'?'_volts':'')],label=({mic:'实机录音',base:'W4 100%',mixCut:'满推 · 隔离 C103',organCut:'满推 · 隔离 C93'})[key]||'W4 '+key.slice(5)+'%'
   const cols=[v.upper_pct,v.LINPUT?.H8_H4_dB,x.H8_H4_dB,x.H12_H4_dB,x.lock,x.depth_dB]
   html+='<tr><th style="text-align:left">'+label+'</th>'+cols.map((n,i)=>'<td style="padding:5px 8px;text-align:right;color:'+(key==='mic'?'#ffc16f':'#84dbcd')+'">'+(n===undefined?'—':n.toFixed(i===4?3:2))+'</td>').join('')+'</tr>'
  }
  el('partialTable').innerHTML=html+'</table>'
 }
 sel.onchange=el('partialMode').onchange=draw
 draw()
})()
