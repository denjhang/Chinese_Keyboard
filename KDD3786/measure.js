function solveOffline(data,options){
 return new Promise((resolve,reject)=>{
 const src=pitchLoop.toString()+';'+transient.toString()+';onmessage=e=>{try{e.data[1].progress=progress=>postMessage({progress});postMessage(transient(...e.data))}catch(e){postMessage({error:e.message})}}'
 const url=URL.createObjectURL(new Blob([src],{type:'text/javascript'}))
 const worker=new Worker(url)
 function done(){worker.terminate();URL.revokeObjectURL(url);$('stopSim').disabled=true}
 $('stopSim').disabled=false
 $('stopSim').onclick=()=>{done();reject(Error('已停止计算'))}
 worker.onmessage=e=>{
 if(e.data.progress){$('simStatus').textContent='计算中 · '+(100*e.data.progress).toFixed(1)+'%';return}
 done();if(e.data.error)reject(Error(e.data.error));else resolve(e.data)}
 worker.onerror=e=>{done();reject(Error(e.message))}
 worker.postMessage([data,options])
 })
}
function measurements(){
 $('spiceDownload').href=$('spiceAudio').src
 const box=document.createElement('article')
 box.innerHTML=`<h3>器件瞬态分析</h3>
 <p>独立离线求解 · 48 kHz · 从直流工作点起算。按键、音色和推子改变后重新计算。跨板线按接通处理。</p>
 <div class=row><label>选频触点 · 0 松键<input id=sk type=number min=0 max=37 value=21></label>
 <label>时长 ms<input type=number min=1 max=2000 id=spanMs value=25></label>
 <label>激励<select id=exc><option>自由运行</option><option>CLK1 注入 7040 Hz</option></select></label>
 <button id=runSim>求解</button><button id=stopSim disabled>停止</button><select id=probe></select><button id=csvSim disabled>导出 CSV</button></div>
 <div id=directSound hidden><p id=spStats></p><audio controls id=directAudio></audio> <a id=directWav download="KDD3786-speakers.wav" style="color:#69decb">下载双声道 WAV</a></div>
 <p id=simStatus></p><canvas id=traceSim width=1100 height=220 style="width:100%;height:180px"></canvas><p id=rangeSim></p>
 <details><summary>末帧晶体管工作点 · 导电电流</summary><div id=qtable style="overflow:auto"></div></details>
 <p>双结 Ebers–Moll、结电容、二极管、RC 和有限触点电阻参与节点求解。4069 使用连续转移曲线，4520 和 4017 按采样边沿更新，未模拟芯片内部晶体管及精确传播延迟。器件参数可在工作台调整。实物 MC14017BCP 和 MC14069U 系列按同功能器件建模。</p>`
 $('directComparison').after(box)
 let result
 function plot(){
 if(!result)return
 const {names,samples}=result,k=$('probe').selectedIndex,w=samples.map(v=>v[k])
 const lo=Math.min(...w),hi=Math.max(...w),r=Math.max(.001,hi-lo)
 const c=$('traceSim').getContext('2d')
 c.fillStyle='#081721';c.fillRect(0,0,1100,220);c.strokeStyle='#1c3642'
 for(let i=0;i<1100;i+=55)c.strokeRect(i,0,55,220)
 c.strokeStyle='#5de6c9';c.lineWidth=2;c.beginPath()
 w.forEach((x,j)=>c.lineTo(j*1099/(w.length-1),110-(x-(lo+hi)/2)*192/r));c.stroke()
 $('rangeSim').textContent=names[k]+'　'+lo.toFixed(6)+' ~ '+hi.toFixed(6)+' V　峰峰值 '+(hi-lo).toPrecision(4)+' V'
 }
 $('probe').onchange=plot
 $('runSim').onclick=()=>{
 $('directSound').hidden=true
 $('directAudio').pause()
 if($('directAudio').src)URL.revokeObjectURL($('directAudio').src)
 $('runSim').disabled=true;$('csvSim').disabled=true;$('simStatus').textContent='正在解算…'
 setTimeout(async()=>{
 try{
 const keep=$('probe').value||'ROUT'
 const diagnostic=!!idx('exc')
 result=await solveOffline(CAD,{ms:Math.max(1,Math.min(2000,+$('spanMs').value||5)),clock:diagnostic?7040:0,key:Math.max(0,Math.min(37,Math.round(val('sk')))),tone:idx('tone'),style:idx('styleSel'),mode:idx('mode'),W1:val('main'),W2:val('acc'),W3:(val('tempo')-50)/1.5,W4:val('mand'),volts:$('volts')?val('volts'):CAD.parts.B1.params.V})
 if(!diagnostic){
 const {wav,scale,peak}=speakerTrack(result,CAD)
 $('directAudio').src=$('directWav').href=URL.createObjectURL(new Blob([wav],{type:'audio/wav'}))
 $('spStats').textContent='自由运行 · 左 SP2 / 右 SP1 · 峰值 '+peak.map(x=>x.toFixed(4)).join(' / ')+' V · 满幅 '+scale.toFixed(3)+' V'
 $('directSound').hidden=false
 }
 const {peak,q,names,samples,iterations}=result
 $('probe').replaceChildren(...names.map(n=>new Option(n,n)));$('probe').value=keep
 $('simStatus').textContent=names.length+' 节点 · '+samples.length+' 帧 · '+iterations+' 次迭代 · 主网收敛残差 '+peak.toExponential(2)+' A'+(result.localPeak?' · 主振残差 '+result.localPeak.toExponential(2)+' A':'')
 $('qtable').innerHTML='<table><tr><th>位号</th><th>Vbe / V</th><th>Vce / V</th><th>Ic / A</th><th>Ib / A</th></tr>'+q.map(a=>'<tr>'+Object.values(a).map(x=>'<td style="padding:5px 12px">'+(typeof x==='string'?x:x.toPrecision(5))+'</td>').join('')+'</tr>').join('')+'</table>'
 plot();$('csvSim').disabled=false
 }catch(e){result=null;$('simStatus').textContent=e.message;$('qtable').replaceChildren();$('rangeSim').replaceChildren();$('traceSim').width=1100}
 finally{$('runSim').disabled=false}
 },30)
 }
 $('csvSim').onclick=()=>{
 const a=document.createElement('a'),{names,samples,dt}=result
 a.href=URL.createObjectURL(new Blob([['time_s,'+names,...samples.map((v,i)=>(i+1)*dt+','+v)].join('\n')]))
 a.download='KDD3786-transient.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000)
 }
}
measurements()

