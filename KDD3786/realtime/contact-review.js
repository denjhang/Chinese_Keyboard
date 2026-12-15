;(()=>{
 const players=[...document.querySelectorAll('#contactReview audio')]
 const box=document.getElementById('contactRows')
 box.style.overflowX='auto'
 const summary=(title,side,field)=>'<tr><th>'+title+'</th>'+contactData.map(d=>{
  const v=(side?d[side]:d)?.[field]
  return '<td>'+(Number.isFinite(v)?v.toFixed(2)+' dB':'—')+'</td>'
 }).join('')+'</tr>'
 const rows=contactData[0].held.map(({ms:[a,b]},i)=>{
  const label=[a,b].map(x=>(250.3+x/1000).toFixed(2)).join(' – ')
  return '<tr><td>'+label+'</td>'+contactData.map((d,j)=>
   '<td><button data-row="'+i+'" data-track="'+j+'">▶ '+d.held[i].depth_dB.toFixed(2)+'</button></td>').join('')+'</tr>'
 })
 box.innerHTML='<table style="border-spacing:8px;white-space:nowrap"><tr><th>视频时间（秒）</th><th>实机</th><th>旋律与伴奏</th><th>伴奏</th><th>弹拨</th><th>自由振动</th><th>假设密闭箱</th><th>2A 三路 0.5 µF</th><th>2A 关闭弹拨</th><th>2A 三路 1 µF</th><th>2A W5 估值</th></tr>'+rows.join('')+
 '<tr><th>起伏中位数</th>'+contactData.map(d=>'<th>'+d.held_median_dB.toFixed(3)+' dB</th>').join('')+'</tr>'+
 summary('合并 · 四次 / 基频','','median_H4_H1_dB')+
 summary('左 · 四次 / 基频','left','median_H4_H1_dB')+
 summary('右 · 四次 / 基频','right','median_H4_H1_dB')+
 summary('左 · 起伏中位数','left','held_median_dB')+
 summary('右 · 起伏中位数','right','held_median_dB')+'</table>'
 let active=null,frame=0
 function stop(){
  cancelAnimationFrame(frame)
  const old=active;active=null
  if(old)old.pause()
 }
 for(const p of players){
  p.addEventListener('play',()=>{for(const q of players)if(q!==p)q.pause()})
  p.addEventListener('pause',()=>{if(p===active&&p.paused){active=null;cancelAnimationFrame(frame)}})
 }
 box.onclick=e=>{
  const b=e.target.closest('button[data-track]')
  if(!b)return
  stop()
  const p=active=players[b.dataset.track]
  const [from,to]=contactData[0].held[b.dataset.row].ms
  p.currentTime=from/1000
  function tick(){
   if(p!==active)return
   if(!p.seeking&&p.currentTime>=to/1000)stop()
   else frame=requestAnimationFrame(tick)
  }
  p.play().then(tick).catch(err=>{if(p===active&&err.name!=='AbortError'){stop();b.title=err.message}})
 }
})()
