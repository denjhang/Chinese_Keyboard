function matrixReview(el,locate){
 const box=el('matrixReview'),keys=el('matrixKeys'),out=el('matrixReadout')
 let j=20
 function render(){
  const index=Math.max(0,el('styleSel').selectedIndex)*12+Math.max(0,el('mode').selectedIndex)*6+Math.max(0,el('tone').selectedIndex)
  const rows=keyMatrix[index],metric=el('matrixMetric').selectedIndex
  const value=r=>metric===6?Math.max(r[6],r[7]):r[metric]
  const max=Math.max(1e-10,...rows.map(value))
  const name=i=>i===37?'松键':'SK'+(i+1)
  keys.innerHTML=rows.map((r,i)=>{
   const v=value(r),color=metric===6&&v>25?'171,73,30':'14,125,118'
   return '<button style="padding:4px 1px;color:white;background:rgba('+color+','+(.23+.77*v/max)+');'+(j===i?'outline:2px solid #ffce82':'')+'" title="'+name(i)+'">'+name(i)+'<br>'+Number(v.toFixed(2))+'</button>'
  }).join('')
  const [edges,l,r,h,c,it,t1,t2,reduced]=rows[j]
  out.textContent=name(j)+' · 时钟 '+edges+' 沿 · '+(reduced?'帧末降阶':'帧末完整求解')+' ｜ 左 '+l.toFixed(4)+' V · 右 '+r.toFixed(4)+' V ｜ TRIG '+h+' 次 · CLK3 '+c+' 次 ｜ '+it+' 次迭代 · 两块各 '+t1+' / '+t2+' ms'
  Array.from(keys.children).forEach((b,i)=>b.onclick=()=>{
   j=i;render()
   if(i<37)locate('SK'+(i+1),'K'+(i+1))
  })
 }
 box.ontoggle=()=>{if(box.open)render()}
 el('matrixMetric').onchange=render
 for(const id of ['tone','styleSel','mode'])el(id).addEventListener('input',()=>{if(box.open)render()})
}
