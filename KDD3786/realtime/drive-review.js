// Measure identical 16 ms Hann windows at 2 ms intervals in the Worker.
function driveDepth(x){
 const re=[],im=[],env=[]
 for(let i=0;i<768;i++){
  const h=.5-.5*Math.cos(2*Math.PI*i/767),p=2*Math.PI*645*i/48000
  re.push(h*Math.cos(p));im.push(h*Math.sin(p))
 }
 for(let i=4416;i<18816;i+=96){
  let mean=0,r=0,b=0
  for(let j=0;j<768;j++)mean+=x[i+j]/768
  for(let j=0;j<768;j++){const y=x[i+j]-mean;r+=y*re[j];b+=y*im[j]}
  env.push(Math.hypot(r,b))
 }
 env.sort((a,b)=>a-b)
 function quantile(p){const f=p*(env.length-1),j=Math.floor(f);return env[j]+(env[j+1]-env[j])*(f-j)}
 return 20*Math.log10(quantile(.9)/quantile(.1))
}
function driveSolve(module,plan,progress){
 const m=makeBoard(module,plan),n=24000,samples=new Float64Array(n*2)
 const ids=['MO','LINPUT'].map(k=>plan.outer.indexOf(k))
 const signals=Array.from({length:4},()=>new Float32Array(n))
 let power=0,heat=0
 const coil=plan.speakers?.[0],re=coil?coil[2]:8,imp=coil?2*48000*coil[3]:0
 let lastV=m.voltage(plan.outer.indexOf('V9'))-m.voltage(plan.outer.indexOf('LSP'))
 let lastI=lastV/re,lastU=0
 for(let i=0;i<n;i++){
  if(i===48)m.press(21)
  const ptr=m.render(1)
  if(!ptr)throw Error('未收敛，采样点 '+i)
  const [l,r]=new Float64Array(m.memory.buffer,ptr,2)
  samples[2*i]=l;samples[2*i+1]=r
  signals[0][i]=m.voltage(ids[0]);signals[1][i]=m.voltage(ids[1])
  signals[2][i]=l;signals[3][i]=(l+r)/2
  // Invert the trapezoidal coil equation using the solved diaphragm velocity.
  const u=coil?new Float64Array(m.memory.buffer,m.cones(),1)[0]:0
  const current=coil?(l+lastV+(imp-re)*lastI-coil[4]*(u+lastU))/(imp+re):l/re
  if(i>=4800&&i<19200){
   power+=l*current/14400
   heat+=current*current*re/14400
  }
  lastI=current;lastU=u;lastV=l
  if(i%2400===0)progress(i/n)
 }
 return {...encodeStereo(samples,48000,10),depth:signals.map(driveDepth),power,heat,edges:m.edges()}
}
function drivePlan(data,bf,W4,ampBuild='drawing',speaker='resistor'){
 if(!(bf>=1&&bf<=1000&&W4>=0&&W4<=100))throw Error('请检查 BF 和 W4 范围')
 const d=structuredClone(data)
 d.parts.C91.params.F=.5e-6;d.parts.Q92.params.BF=bf
 for(const k of ['SP1','SP2'])d.parts[k].params.ohm=8
 // Match the 10 kΩ / 85% sweep and SPICE deck down to floating point rounding.
 d.parts.W5.params.ohm=10000
 return circuitPlan(d,{tone:0,style:5,mode:1,rate:48000,volts:9,W1:70,W2:70,W3:75,W4,W5:85,feedback2A:true,candidate2A:true,ampBuild,speaker},transient)
}
if(typeof document!=='undefined')(()=>{
 const el=k=>document.getElementById('drive'+k)
 let worker,url,media
 const msg=s=>el('Status').textContent=s
 const stop=()=>{
  worker?.terminate();worker=null
  if(url)URL.revokeObjectURL(url)
  url=null;el('Run').disabled=false;el('Stop').disabled=true
 }
 el('Stop').onclick=()=>{stop();msg('已取消')}
 el('Table').innerHTML='<table style="border-spacing:12px;white-space:nowrap"><tr><th>BF / W4</th><th>Q92 集电极</th><th>左功放输入</th><th>左端</th><th>两端平均</th><th>左路功率</th></tr>'+driveData.map(([bf,w,...a],i)=>
  '<tr><td><button data-case="'+i+'">'+bf+' / '+w+'%</button></td>'+a.map((v,j)=>'<td>'+v.toFixed(j===4?3:2)+(j===4?' W':' dB')+'</td>').join('')+'</tr>').join('')+'</table>'
 el('Table').onclick=e=>{
  const b=e.target.closest('button[data-case]')
  if(!b||worker)return
  const [bf,w]=driveData[+b.dataset.case]
  el('BF').value=bf;el('Level').value=w
  el('Build').value='drawing';el('Load').value='resistor'
  el('Media').hidden=true;el('Audio').pause();msg('已载入参数，点击求解可试听')
 }
 el('Run').onclick=()=>{
  const bf=el('BF').valueAsNumber,w=el('Level').valueAsNumber
  try{
   const build=el('Build').value||'drawing',load=el('Load').value||'resistor'
   const plan=drivePlan(CAD,bf,w,build,load)
   el('Audio').pause();el('Media').hidden=true
   el('Run').disabled=true;el('Stop').disabled=false
   const source=[makeBoard,driveDepth,driveSolve,encodeStereo].map(f=>f.toString()).join('\n')+`
   onmessage=({data})=>{try{
    const result=driveSolve(new WebAssembly.Module(data.binary),data.plan,progress=>postMessage({progress}))
    postMessage(result,[result.output])
   }catch(e){postMessage({error:e.message})}}`
   url=URL.createObjectURL(new Blob([source],{type:'text/javascript'}))
   worker=new Worker(url)
   worker.onerror=e=>{stop();msg(e.message)}
   worker.onmessage=({data:d})=>{
    if('progress' in d){msg('正在求解 '+Math.round(d.progress*100)+'%');return}
    stop()
    if(d.error){msg(d.error);return}
    if(media)URL.revokeObjectURL(media)
    media=URL.createObjectURL(new Blob([d.output],{type:'audio/wav'}))
    el('Audio').src=el('Save').href=media;el('Media').hidden=false
    msg('BF '+bf+' · W4 '+w+'% · '+({drawing:'图 A',right:'右路空装',both:'双空装'})[build]+' · '+({resistor:'电阻',free:'自由振动',sealed:'假设密闭箱'})[load]+' · 集电极 / 左输入 / 左端 / 平均　'+d.depth.map(x=>x.toFixed(2)).join(' / ')+' dB · 左路输入 '+d.power.toFixed(3)+' W'+(load==='resistor'?'':' · 线圈铜耗 '+d.heat.toFixed(3)+' W')+' · 满幅 '+d.scale.toFixed(2)+' V')
   }
   worker.postMessage({plan,binary:Uint8Array.from(atob(KDD_WASM),c=>c.charCodeAt(0))})
  }catch(e){stop();msg(e.message)}
 }
})()
