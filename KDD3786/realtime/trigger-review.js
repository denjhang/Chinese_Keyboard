function triggerReview(el,cad,locate){
 const mode=el('triggerMode'),buttons=el('triggerBeats'),pins=el('triggerPins')
 function show(i){
  const run=triggerRuns[mode.selectedIndex],a=run.ng.beats[i],b=run.wasm.beats[i]
  const fmt=v=>v.toFixed(3)
  const output='S'+a.count,icPin=cad.parts.IC3.nets.indexOf(output)+1
  const branch=[0,1,2,3].find(j=>cad.parts['CT'+j].nets[0]===output)
  const down=a.downEdges>0
  const text=down?'重拍':a.active.length?'触发':branch===undefined?'无触发支路':'K3 抑制'
  el('triggerStats').innerHTML='<p>周期 · ngspice / WASM<br>'+fmt(run.ng.cycle_ms)+' / '+fmt(run.wasm.cycle_ms)+' ms</p>'
  buttons.innerHTML=run.ng.beats.map((x,j)=>'<button data-beat="'+j+'" class="'+(j===i?'on':'')+'">'+x.count+(x.downEdges?' ◆':x.active.length?' ●':'')+'</button>').join('')
  pins.innerHTML='<p>IC3 第 '+icPin+' 脚 · '+text+'</p><small>TRIG 峰值 / V<br>'+fmt(a.trigger)+' / '+fmt(b.trigger)+'<br>高于 4.5 V 的时长 / ms<br>'+fmt(a.high_ms)+' / '+fmt(b.high_ms)+'</small><p></p>'
  function add(id,n){
   const btn=document.createElement('button')
   btn.textContent=id+' · '+n
   btn.onclick=()=>locate(id,n)
   pins.append(btn)
  }
  add('IC3',output)
  if(branch!==undefined){
   if(!a.active.length)add('K3',output)
   add('CT'+branch,output);add('RT'+branch,'P'+branch);add('DT'+branch,'TRIG')
   add('K2','TRIG')
  }
  if(down){
   add(a.count?'D51':'D52','DOWN');add('C53','BEATP');add('K2','BEATP')
  }
 }
 buttons.onclick=e=>{if(e.target.dataset.beat!==undefined)show(+e.target.dataset.beat)}
 mode.onchange=()=>show(0)
 show(0)
}
