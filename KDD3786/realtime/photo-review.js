;(()=>{
 const el=id=>document.getElementById('photo'+id)
 const load=el('Load'),side=el('Side'),hold=el('Hold')
 const names={'contact-reference':'实机录音','contact-mix_photo':'8 Ω 端电压','photo-free-volts':'自由空气端电压','photo-free-pressure':'自由空气声压','photo-sealed-volts':'密闭箱端电压','photo-sealed-pressure':'密闭箱声压'}
 const ref=photoResponse['contact-reference'].mix
 names['contact-mix_fine']='8 Ω · 主振 0.326 µs'
 names['contact-mix_finer']='8 Ω · 主振 0.163 µs'
 names['photo-shared-volts']='共腔端电压'
 names['photo-shared-pressure']='共腔声压'
 load.innerHTML=Object.keys(names).slice(1).map(k=>'<option value="'+k+'">'+names[k]+'</option>').join('')
 load.value='photo-sealed-pressure'
 hold.innerHTML='<option value="-1">六段中位数</option>'+ref.holds.map((r,i)=>'<option value="'+i+'">第 '+(i+1)+' 段</option>').join('')
 hold.value='-1'
 const fmt=v=>v.toFixed(2)
 function draw(){
  const pick=k=>photoResponse[k][k==='contact-reference'?'mix':side.value]
  const current=pick(load.value),i=Number(hold.value)
  el('Loss').innerHTML=Object.entries(stereoLoss).map(([id,d])=>{
   const row=i<0?d.median:d.holds[i]
   const numbers=[i<0?row.H1:row.H1.sum_dB,i<0?row.H4:row.H4.sum_dB,row.delta,row.band_delta,row.observed]
   return '<tr><td>'+(id==='contact-stereo'?'录像双声道':names[id])+'</td>'+numbers.map(x=>'<td>'+fmt(x)+' dB</td>').join('')+'</tr>'
  }).join('')
  const profile=d=>i<0?d.shape_dB:d.profiles[i]
  const stats=d=>i<0?d.median:d.holds[i]
  const a=profile(ref),b=profile(current)
  const low=Math.floor(Math.min(...a,...b,-20)/10)*10,high=Math.ceil(Math.max(...a,...b,10)/10)*10
  const y=v=>45+195*(high-v)/(high-low)
  let svg='<svg viewBox="0 0 880 275" width="100%" style="background:#101c26;border-radius:10px" font-size="14" fill="#dce6ed">'
  svg+='<text x="62" y="24" fill="#63e3d3">实机混合录音</text><text x="250" y="24" fill="#ffc16f">'+names[load.value]+'</text>'
  for(let v=low;v<=high;v+=10)svg+='<text x="4" y="'+(y(v)+5)+'">'+v+' dB</text><path stroke="'+(v?'#324351':'#8da1b7')+'" d="M60 '+y(v)+'H864"/>'
  for(let j=0;j<12;j++){
   const x=91+j*67
   svg+='<text x="'+x+'" text-anchor="middle" y="264">H'+(j+1)+'</text>'
   for(const [u,v,c] of [[x-19,a[j],'#63e3d3'],[x+1,b[j],'#ffc16f']]){
    svg+='<rect x="'+u+'" y="'+Math.min(y(0),y(v))+'" width="18" height="'+Math.max(1,Math.abs(y(v)-y(0)))+'" fill="'+c+'"><title>H'+(j+1)+' · '+fmt(v)+' dB</title></rect>'
   }
  }
  el('Graph').innerHTML=svg+'</svg>'
  const r=stats(ref),s=stats(current)
  el('Summary').textContent='电路相对录音　H4 音高 '+fmt(1200*Math.log2(s.H4_Hz/r.H4_Hz))+' 音分　H4/H1 '+fmt(s.H4_H1_dB-r.H4_H1_dB)+' dB　645 Hz 起伏 '+fmt(s.depth645_dB-r.depth645_dB)+' dB'
  el('Rows').innerHTML=Object.keys(names).map(k=>{
   const d=pick(k),m=d.median
   return '<tr style="color:'+(k===load.value?'#ffc16f':d===ref?'#63e3d3':'inherit')+'">'+[names[k],fmt(m.H4_Hz)+' Hz',fmt(m.H4_H1_dB)+' dB',fmt(m.depth645_dB)+' dB',d.mod_Hz+' Hz',d===ref?'—':fmt(d.shapeMAE_dB)+' dB'].map(v=>'<td>'+v+'</td>').join('')+'</tr>'
  }).join('')
 }
 load.onchange=hold.onchange=side.onchange=draw
 draw()
})()
