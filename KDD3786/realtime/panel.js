// Contact recording is silent. Export the terminal signal and optional piston estimate separately.
function contactPanel(){
 const box=document.createElement('article')
 box.innerHTML=`<div class="row between"><b>C++ / WebAssembly · 整机电路录制</b>
 <div class=row><button id=recordKeys>开始记录按键</button><button id=renderKeys disabled>重新计算</button><button id=abortKeys disabled>取消</button></div></div>
 <p id=recordInfo>点击记录，再弹上方琴键。最长 6 秒，记录时静音，结束后离线计算。常规演奏使用实时电路求解。</p>
 <label>离线求解与 WAV <select id=solveRate><option value=48000>48 kHz · 20.83 µs</option><option value=192000>192 kHz · 5.21 µs</option></select></label>
 <label>主振荡器积分步长 <select id=oscRate><option value=768000>1.302 µs · 默认</option><option value=1536000>0.651 µs</option><option value=3072000>0.326 µs</option><option value=6144000>0.163 µs</option></select></label>
 <small>仅影响离线求解。步长越短，计算越慢。分频器停在不同状态时，松键尾音可能有明显差别。</small>
 <p>切换后点击重新计算，同一段按键的起止时间保持不变。192 kHz 计算较慢，适合检查短促的电流尖峰。对照 CSV 按较高采样率排列，低采样率未测的时刻留空。</p>
 <label>扬声器负载 <select id=driverMode><option value=resistor>8 Ω 电阻基准</option><option value=free>动圈 · 自由振动</option><option value=sealed>动圈 · 独立密闭箱</option><option value=shared>动圈 · 共用密闭腔（假设）</option></select></label>
 <details><summary>主振反馈对照 · 图 2A</summary>
 <label><input type=checkbox id=supplyB>实时与离线采用图 B 候选供电 · Q91 集电极及 R95 接 V9</label>
 <label><input type=checkbox id=transportIS>Q91、Q92 按 SPICE 传输饱和电流换算两个结 · 27 °C</label>
 <label><input type=checkbox id=pulseRefine>实时与离线细分 VIB 翻转和 Q91 充电过程 · 细分下限约 1.30 µs，切换会重启试听并增加计算量</label>
 <label><input type=checkbox id=edgeMode>离线实验 · 按 IC1 同步分频输出翻转切分求解，计入估算的时钟传播延迟</label>
 <small>完整主振按子步两端电压插值，同一组分频位共用传播延迟。电源与反馈仍按音频帧交换。</small>
 <label>离线实验 · Q43 反向基射击穿电压 <select id=q43EB><option value="0">关闭</option><option value="5">5 V</option><option value="6">6 V</option><option value="7">7 V</option></select></label>
 <small>以上均为假设值。参考电流 10 µA，指数电压尺度 50 mV。选择 Q43.B 探针并重新计算，观察松键后的 GB 恢复过程。</small>
 <label><input type=checkbox id=localNewton>实时与离线试验 · 主板逐结限制牛顿迭代步幅（会改变自适应步长和波形）</label>
 <small>默认按图 A 接 V8。图 B 孔位下可查看候选铜箔，实物通断待测。候选供电使用通用求解器，演奏可能变慢。</small>
 <label><input type=checkbox id=feedback2A>采用 3R6、3R7 分压和 3R8 反馈网络</label>
 <label><input type=checkbox id=candidate2A>图 2A 下使用 37 键反推阻值（覆盖 RK 编辑值）</label>
 <details><summary>查看候选电阻</summary>${CAD.feedback2A.candidate.source}<p>${CAD.feedback2A.candidate.ohms.map((r,i)=>'RK'+(i+1)+' '+r+' Ω').join(' · ')}</p></details>
 <p>实时演奏和本面板录制共用以下设置。改值会重启实时求解。3R11 接时钟输入，3R6 从 OSC 接到分压中点，3R7 从中点接地，3R8 从中点接到 DIV。3R11 取实物丝印，候选键床阻值为反推值，尚未实测。</p>
 <div class=row>${CAD.feedback2A.branches.map(r=>'<label>'+r.ref+' Ω <input type=number min=0.01 step=any id="fb'+r.ref+'" value="'+r.ohm+'" style="width:86px"></label>').join('')}
 <label>键床电阻倍率 <input type=number id=ladderRatio value=1 min=0.01 step=any style="width:82px"></label></div>
 <p>倍率作用于所选电阻表，1 表示不缩放。该组参数独立于基准版 R16、R17、R18 的编辑。</p></details>
 <p>动圈模型将反电动势反馈至功放。SP1 与 SP2 的机电参数可在元件详情修改。箱容等参数为估值。声压采用低频活塞近似，每路独立按轴向 1 米估算，未模拟后向辐射、琴箱漏气或房间反射。</p>
 <label><input type=checkbox id=fixedW5>W5 按照片估计固定为 1.5 kΩ（未选时读取板内电阻位置）</label>
 <label>功放反馈 <select id=ampBuild><option value=drawing>图 A · 两路各 2200 pF</option><option value=right>右路 CR2 空装</option><option value=both>两路均空装（左路待核）</option></select></label>
 <details><summary>计算设置</summary><p>从首次按键起记录 K2、K3、K4 和五个电位器的操作。重算保留操作时间和初值，未动过的控制器采用重算时的设置。松键后继续计算 100 毫秒。支持 BJ3、BJ6、PLUCK 和 MELODY 断路。</p></details>
 <div class=row><label>器件探针 <select id=capProbe><option value="">关闭</option>
 <optgroup label="晶体管 · C 集电极 / B 基极 / E 发射极">${Object.values(CAD.parts).filter(p=>p.id.startsWith('Q')).map(p=>p.nets.map((n,i)=>'<option value="'+p.id+'.'+'CBE'[i]+'">'+p.id+'.'+'CBE'[i]+' · '+n+'</option>').join('')).join('')}</optgroup>
 <optgroup label="电容 · 两端差分">${Object.values(CAD.parts).filter(p=>p.id.startsWith('C')).map(p=>'<option value="'+p.id+'">'+p.id+' · '+p.nets.join(' → ')+'</option>').join('')}</optgroup></select></label><small>选择后记录按键或重新计算</small></div>
 <article id=capResult hidden><b id=capTitle></b><p id=capStats></p>
 <div class=row><label>时间窗 <select id=capSpan><option value="0">全段</option><option>100</option><option>20</option><option>2</option></select> ms</label>
 <label>起点 <input type=range id=capStart min=0 step=0.1 value=0></label><a id=capExport style="color:#84dbcd" href="#">导出 CSV</a></div>
 <canvas id=capPlot width=1200 height=250 style="width:100%;height:190px"></canvas><p id=capPoint></p>
 <small>上图为电压，下图为电流。晶体管显示管脚对地电压，流入管脚为正，含结电容电流。电容从第一端指向第二端。每帧记录最后一个子步，短于采样间隔的尖峰可能漏采。蓝绿色为本次计算，橙色为同一段按键上一次同一探针的计算。</small></article>
 <div id=take hidden><audio id=takeAudio controls></audio> <a style="color:#84dbcd" id=takeWav download="KDD3786-WASM.wav">下载 WAV</a>
 <div id=coneTake hidden><p id=coneInfo></p><audio id=coneAudio controls></audio> <a id=coneWav style="color:#84dbcd" download="KDD3786-pressure.wav">下载估算声压 WAV</a></div>
 <details id=pairTake hidden><summary>双话筒拾音 · 直达声与一次反射</summary>
 <p>两只话筒分别接收两只扬声器的声压。初始单元间距按三维模型的 27.06 个白键间隔、每隔估计 20 mm 换算。未测实际距离、极性或房间反射。</p>
 <div class=row><label>单元间距 cm <input type=number id=pairSpan min=10 max=100 step=0.01 value=54.12></label>
 <label>中心右移 cm <input type=number id=pairOffset min=-150 max=150 value=0></label>
 <label>水平纵距 cm <input type=number id=pairDistance min=10 max=300 value=60></label>
 <label>话筒间距 cm <input type=number id=pairWidth min=0 max=100 value=18></label></div>
 <div class=row><label>单元离面 cm <input type=number id=pairSourceHeight min=0 max=1000 value=10></label>
 <label>话筒离面 cm <input type=number id=pairMicHeight min=0 max=1000 value=10></label>
 <label>声压反射系数 <input type=number id=pairReflection min=0 max=1 step=0.05 value=0></label></div>
 <p>两种高度以同一水平面为零点。系数为 0 时只算直达声，大于 0 时增加一次镜面反射。系数不随频率变化，未测量现场材质。</p>
 <button id=pairApply>更新拾音</button>
 <button id=pairTrial>试用反射对照位置</button>
 <p>对照位置来自 27 个假设位置的共箱 Organ 实验，未测量现场。载入后可把反射系数改为 0 再更新，比较同一位置的直达声。仅改变拾音，保留原电路求解结果。</p>
 <p id=pairInfo></p>
 <audio id=pairAudio controls></audio> <a id=pairWav style="color:#84dbcd">下载双话筒 WAV</a></details>
 <a id=edgeExport hidden download="KDD3786-CLK1.csv"></a><p id=takeLevels></p><p>左、右扬声器端电压 · 主振荡器 · 4520 分频输出</p><canvas width=1200 height=240 id=takePlot style="width:100%;height:180px"></canvas></div>`
 if(typeof releaseTable!=='undefined'){
  box.innerHTML+='<details><summary>松键尾音 · 4520 分频器与步长</summary><p>固定试验 · 依次闭合 SK21、SK9、SK32，再依次松开 SK9、SK21、SK32。最后一次松键在 201 ms。电压取松键后 3–20 ms 去直流有效值。</p>'+
   '<div style="overflow:auto"><table><thead><tr><th>主板 kHz</th><th>主振步长 µs</th><th>CLK1 边沿</th><th>分频状态</th><th>左 mV</th><th>右 mV</th></tr></thead><tbody>'+
   releaseTable.filter(r=>r[2]===201).map(r=>'<tr><td>'+(r[1]?r[0]/1000:'ngspice')+'</td><td>'+(r[1]?(1e6/r[0]/r[1]).toFixed(3):'自适应')+'</td><td>'+r[3]+'</td><td>'+r[4]+'</td><td>'+r[9]+'</td><td>'+r[10]+'</td></tr>').join('')+
   '</tbody></table></div><small>状态按 F8、F4、F2、F1 从低位到高位读取。测试采用原表键阻，电阻负载。未进行相位重置。</small></details>'
 }
 if(typeof switchStudy!=='undefined'){
  const {ng,runs,actions}=switchStudy
  const pair=v=>v.map(x=>x.toFixed(2)).join(' / ')
  const label=([,k,n])=>({mode:'K2',style:'K3',tone:'K4'})[k]+' 第 '+(n+1)+' 档'
  box.innerHTML+='<details><summary>连续换挡 · ngspice 与 WASM 对照</summary>'+
   '<p>固定测试 · 1 ms 按下 SK21，保持至 360 ms。每窗按左 / 右列出扬声器端交流有效值和相对误差。触点直接切换，未模拟弹跳。</p>'+
   '<div style="overflow:auto"><table><thead><tr><th>时间 ms</th><th>操作</th><th>ngspice V</th><th>48 kHz %</th><th>192 kHz %</th></tr></thead><tbody>'+
   ng.windows.map((w,i)=>'<tr><td>'+w.start+'–'+w.end+'</td><td>'+(i?label(actions[i-1]):'SK21')+'</td><td>'+pair(w.levels.map(x=>x.rms))+'</td>'+runs.map(r=>'<td>'+pair(r.error[i])+'</td>').join('')+'</tr>').join('')+
   '</tbody></table></div><small>130 ms 切 K3 时 S2 为高。S0 回升的首个采样时刻（ngspice、48、192 kHz）为 '+[ng,...runs].map(r=>r.down[0].toFixed(4)).join('、')+' ms。各引擎均记录到 5 次 TRIG 上升沿。</small></details>'
 }
 document.querySelector('section').append(box)
 let events=[],recording=false,begin=0,frames=0,limit,worker,url,media,coneURL
 let pairURL,sourcePressure,pairRate
 for(const id of ['coneAudio','takeAudio','pairAudio'])$(id).onplay=()=>{
  for(const other of ['coneAudio','takeAudio','pairAudio'])if(id!==other)$(other).pause()
 }
 function clearPair(){
  $('pairAudio').pause()
  if(pairURL)URL.revokeObjectURL(pairURL)
  pairURL=null;$('pairWav').hidden=$('pairAudio').hidden=true
 }
 $('pairTrial').onclick=()=>{
  for(const [k,v] of Object.entries({Span:54.12,Offset:-25,Distance:30,Width:18,SourceHeight:10,MicHeight:35,Reflection:.7}))$('pair'+k).value=v
  $('pairApply').onclick()
 }
 $('pairApply').onclick=()=>{
  clearPair()
  if(!sourcePressure)return
  try{
   const cm=id=>Number($('pair'+id).value)/100
   const {paths,samples}=microphonePair(sourcePressure,pairRate,{span:cm('Span'),offset:cm('Offset'),distance:cm('Distance'),width:cm('Width'),sourceHeight:cm('SourceHeight'),micHeight:cm('MicHeight'),reflection:Number($('pairReflection').value)})
   const {output,scale}=encodeStereo(samples,pairRate)
   pairURL=URL.createObjectURL(new Blob([output],{type:'audio/wav'}))
   $('pairWav').hidden=$('pairAudio').hidden=false
   $('pairAudio').src=$('pairWav').href=pairURL
   $('pairWav').download='KDD3786-mics-'+pairRate+'.wav'
   $('pairInfo').textContent=paths.map(p=>(p.mic?'右':'左')+'话筒 ← '+(p.driver?'SP1':'SP2')+(p.reflection?' 反射 ':' 直达 ')+(p.r*100).toFixed(1)+' cm / '+(p.delay*1000/pairRate).toFixed(3)+' ms').join(' · ')+' · 满幅 '+scale.toFixed(3)+' Pa'
  }catch(e){$('pairInfo').textContent=e.message}
 }
 const rate=48000,msg=s=>$('recordInfo').textContent=s
 let lastCapture=null,csvURL,priorLevels='',edgeURL
 function showEdges(times){
  if(edgeURL)URL.revokeObjectURL(edgeURL)
  edgeURL=null
  $('edgeExport').hidden=!times?.length
  if(!times?.length)return
  const csv=['edge,time_s,interval_us,divider_state']
  times.forEach((t,i)=>csv.push([i+1,t.toFixed(12),i?((t-times[i-1])*1e6).toFixed(6):'',(i+1)&15].join(',')))
  $('edgeExport').href=edgeURL=URL.createObjectURL(new Blob([csv.join('\n')+'\n'],{type:'text/csv'}))
  $('edgeExport').textContent='导出 CLK1 上升沿 · '+times.length+' 个'
 }
 function showLevels(x,fs){
  const n=x.length/2
  const levels=[0,1].map(ch=>{
   let mean=0,sum=0,peak=0
   for(let i=ch;i<x.length;i+=2)mean+=x[i]/n
   for(let i=ch;i<x.length;i+=2){
    const v=x[i]-mean
    sum+=v*v
    peak=Math.max(peak,Math.abs(v))
   }
   return (ch?'右 ':'左 ')+Math.sqrt(sum/n).toPrecision(5)+' / '+peak.toPrecision(5)
  })
  const label=fs/1000+' kHz · '+levels.join(' · ')
  $('takeLevels').textContent='扬声器端电压 · 全段去直流有效值 / 绝对峰值（V）　'+label+(priorLevels?'　上次 '+priorLevels:'')
  priorLevels=label
 }
 function showCapture(c){
  const previous=lastCapture?.id===c.id?lastCapture:null
  lastCapture=c
  $('capResult').hidden=false
  const title=x=>x.pin===undefined?x.id+' · '+Number((x.F*1e6).toPrecision(6))+' µF · ESR '+x.ESR+' Ω':
    x.id+' · BF '+x.BF+' · BR '+x.BR+' · Is '+x.Is+' A'+(x.eb?' · Q43 反向击穿假设 '+x.eb+' V':'')
  const summary=s=>{
   let peak=0,sum=0
   for(let i=1;i<s.values.length;i+=3){const a=s.values[i];peak=Math.max(peak,Math.abs(a));sum+=a*a}
   return title(s)+' · '+s.rate/1000+' kHz · 电流绝对峰值 '+(peak*1000).toPrecision(4)+' mA · 有效值 '+(1000*Math.sqrt(sum*3/s.values.length)).toPrecision(4)+' mA'
  }
  $('capTitle').textContent=summary(c)+' · '+(c.pin===undefined?c.nets.join(' → '):c.nets[0]+' 对地')+(previous?'　上次 '+summary(previous):'')
  const count=c.values.length/3*rate/c.rate,plot=$('capPlot'),g=plot.getContext('2d')
  const grid=Math.max(c.rate,previous?.rate||0)
  function draw(){
   const n=Math.min(count,Math.round(Number($('capSpan').value)*48)||count)
   $('capStart').max=(count-n)/48
   const start=Math.min(count-n,Math.round(Number($('capStart').value||0)*48))
   g.fillStyle='#081921';g.fillRect(0,0,1200,250)
   const labels=[]
   for(let j=0;j<2;j++){
    let low=Infinity,high=-Infinity
    const series=previous?[previous,c]:[c]
    for(const s of series)for(let i=start*s.rate/rate;i<(start+n)*s.rate/rate;i++){
     const v=s.values[3*i+j];low=Math.min(low,v);high=Math.max(high,v)
    }
    const fmt=v=>Number((v*(j?1000:1)).toPrecision(4))+(j?' mA':' V')
    labels.push(fmt(low)+' 至 '+fmt(high))
    const y=v=>115+j*125-100*(v-low)/(high-low||1)
    g.fillStyle='#b5cad2';g.font='15px sans-serif';g.fillText(fmt(high),5,22+j*125);g.fillText(fmt(low),5,115+j*125)
    for(const s of series){
     g.fillStyle=s===c?'#70ddc8':'#f6b773'
     let prev
     for(let x=0;x<1080;x++){
      const ratio=s.rate/rate
      const first=start*ratio+Math.floor(n*ratio*x/1080),end=start*ratio+Math.floor(n*ratio*(x+1)/1080)
      let a=s.values[3*first+j],b=a
      for(let i=first+1;i<end;i++){const v=s.values[3*i+j];a=Math.min(a,v);b=Math.max(b,v)}
      g.fillRect(110+x,y(Math.max(b,prev??b)),1,Math.max(1,y(Math.min(a,prev??a))-y(Math.max(b,prev??b))+1))
      prev=s.values[3*Math.max(first,end-1)+j]
     }
    }
   }
   $('capStats').textContent=(start/48).toFixed(2)+'–'+((start+n)/48).toFixed(2)+' ms · 显示范围 '+labels.join('　')
   function point(fraction){
    const desc=s=>{
     const i=start*s.rate/rate+Math.floor(fraction*n*s.rate/rate)
     return ((i+1)*1000/s.rate).toFixed(4)+' ms · '+s.values[i*3].toPrecision(5)+' V · '+(s.values[i*3+1]*1000).toPrecision(5)+' mA · '+s.values[i*3+2]+' 子步'
    }
    $('capPoint').textContent=desc(c)+(previous?'　上次 '+desc(previous):'')
   }
   point(0)
   plot.onpointermove=e=>point(Math.max(0,Math.min(1-1e-10,(e.offsetX*1200/plot.clientWidth-110)/1080)))
  }
  $('capSpan').onchange=$('capStart').oninput=draw
  draw()
  $('capExport').onclick=()=>{
   if(csvURL)URL.revokeObjectURL(csvURL)
   const rows=['time_s,voltage_V,current_A,accepted_steps'+(previous?',prior_voltage_V,prior_current_A,prior_steps':'')]
   const chunks=[]
   for(let tick=1;tick<=count*grid/rate;tick++){
    const row=s=>{
     const stride=grid/s.rate
     if(tick%stride)return ',,'
     const i=tick/stride-1
     return s.values.subarray(3*i,3*i+3).join(',')
    }
    rows.push(tick/grid+','+row(c)+(previous?','+row(previous):''))
    if(rows.length>=32768){chunks.push(rows.join('\n')+'\n');rows.length=0}
   }
   chunks.push(rows.join('\n'))
   $('capExport').download='KDD3786-'+c.id+'-'+(c.pin===undefined?c.F+'F':'BF'+c.BF)+(c.eb?'-Q43EB'+c.eb+'V':'')+'-'+c.rate+'.csv'
   $('capExport').href=csvURL=URL.createObjectURL(new Blob(chunks,{type:'text/csv'}))
  }
 }
 const position=()=>Math.min(rate*6,Math.round((performance.now()-begin)*rate/1000))
 let first,lastSettings,edits=[]
 const settings=()=>({mode:idx('mode'),style:idx('styleSel'),tone:idx('tone'),
  W1:val('main'),W2:val('acc'),W3:(val('tempo')-50)/1.5,W4:val('mand'),
  W5:Number.isFinite(val('lfo'))?(val('lfo')-3)/.07:50})
 function recordSetting(){
  if(!recording||!begin)return
  const now=settings(),patch={}
  for(const id in now)if(now[id]!==lastSettings[id])patch[id]=now[id]
  if(Object.keys(patch).length)edits.push([position(),patch])
  lastSettings=now
 }
 for(const id of ['tone','mode','styleSel','main','acc','mand','tempo','lfo'])
  for(const event of ['input','change'])$(id).addEventListener?.(event,recordSetting)
 function change(key){
  if(!recording)return false
  if(!begin&&key){begin=performance.now();first=lastSettings=settings();limit=setTimeout(finish,6000)}
  if(begin&&events.at(-1)?.[1]!==key)events.push([position(),key])
  msg('记录中 · '+events.length+' 次接点变化 · '+(key?'SK'+(key.keys?.join('+')??key):'已松键'))
  return true
 }
 function reset(){
  clearTimeout(limit);recording=false;held=-1;$('status').textContent='READY'
  worker?.terminate();worker=null;if(url)URL.revokeObjectURL(url);url=null
  $('recordKeys').textContent='开始记录按键';$('recordKeys').disabled=false
  $('renderKeys').disabled=!frames;$('abortKeys').disabled=true
  for(const k of ['demo','play','test'])$(k).disabled=!powered
 }
 function finish(){
  if(!recording)return
  if(!begin){reset();msg('尚未按键');return}
  change(0);frames=position()+4800;reset();compute()
 }
 function compute(){
  if(!frames||worker)return
  if(!supportedCuts(CAD,circuit.open)){msg('仅支持 BJ3、BJ6、PLUCK、MELODY 断路，请恢复其他断线');return}
  const opt={rate,mode:idx('mode'),style:idx('styleSel'),tone:idx('tone'),volts:val('volts'),W1:val('main'),W2:val('acc'),W3:(val('tempo')-50)/1.5,W4:val('mand')}
  if(!powered||opt.volts<3){msg('电源关闭或电压不足');return}
  opt.rate=Number($('solveRate').value)===192000?192000:rate
  const oscRate=Number($('oscRate')?.value)
  if([768000,1536000,3072000,6144000].includes(oscRate))opt.substeps=oscRate/opt.rate
  const multiplier=opt.rate/rate,solveFrames=frames*multiplier
  opt.speaker=$('driverMode').value
  opt.supplyB=!!$('supplyB').checked
  opt.transportIS=$('transportIS')?.checked?'gate':false
  opt.pulseRefine=!!$('pulseRefine')?.checked
  opt.edgeMode=!!$('edgeMode')?.checked
  opt.q43EB=Number($('q43EB')?.value||0)
  opt.localNewton=!!$('localNewton')?.checked
  opt.cuts=[...circuit.open]
  const target=$('capProbe').value||''
  if(target.startsWith('Q'))opt.bjtProbe=target
  else opt.capProbe=target
  $('capResult').hidden=true
  opt.W5=Number.isFinite(val('lfo'))?(val('lfo')-3)/.07:50
  opt.ampBuild=$('ampBuild').value||'drawing'
  if($('fixedW5').checked)opt.fixedW5=1500
  if($('feedback2A').checked){
   opt.feedback2A=true
   opt.candidate2A=$('candidate2A').checked
   opt.feedbackValues=CAD.feedback2A.branches.map(r=>Number($('fb'+r.ref).value))
   opt.ladderRatio=Number($('ladderRatio').value)
  }
  $('coneAudio').pause();$('coneTake').hidden=true
  clearPair();sourcePressure=null;$('pairTake').hidden=true
  if(coneURL){URL.revokeObjectURL(coneURL);coneURL=null}
  const start=performance.now()
  $('takeAudio').pause();$('take').hidden=true
  $('recordKeys').disabled=$('renderKeys').disabled=true;$('abortKeys').disabled=false
  msg('正在计算静态工作点…')
  const code=[makeBoard,renderContacts,encodeStereo,radiatedPressure].map(f=>f.toString()).join('\n')+`
  onmessage=({data:d})=>{
   try{
    const module=new WebAssembly.Module(d.binary)
    const a=renderContacts(module,d.plan,d.events,d.frames,progress=>postMessage({progress}))
    const fs=d.plan.setup[1]
    const {output,scale}=encodeStereo(a.samples,fs)
    const pressure=a.velocity?radiatedPressure(a.velocity,d.plan):null
    const cone=pressure?encodeStereo(pressure,fs):null
    delete a.velocity
    postMessage({...a,output,scale,cone,pressure},[output,a.samples.buffer,a.trace.buffer,...(a.capture?[a.capture.values.buffer]:[]),...(cone?[cone.output,pressure.buffer]:[])])
   }catch(e){postMessage({error:e.message})}
  }`
  try{
   url=URL.createObjectURL(new Blob([code],{type:'text/javascript'}));worker=new Worker(url)
   worker.onerror=e=>{reset();msg(e.message)}
   worker.onmessage=({data:d})=>{
    if(d.progress){msg('电路求解 · '+(d.progress*100).toFixed(1)+'%');return}
    reset()
    if(d.error){msg(d.error);return}
    showLevels(d.samples,opt.rate)
    if(d.pulse)$('takeLevels').textContent+='　Q91 集电极 · '+d.pulse.steps+' 个子步 · 时间加权有效值 '+(d.pulse.rms*1000).toFixed(3)+' mA · 子步绝对峰值 '+(d.pulse.peak*1000).toFixed(3)+' mA'
    showEdges(d.crossings)
    if(d.capture)showCapture(d.capture)
    if(media)URL.revokeObjectURL(media)
    media=URL.createObjectURL(new Blob([d.output],{type:'audio/wav'}))
    $('takeAudio').src=$('takeWav').href=media;$('take').hidden=false
    $('takeWav').download='KDD3786-WASM-'+opt.rate+'.wav'
    $('coneWav').download='KDD3786-pressure-'+opt.rate+'.wav'
    if(d.cone){
     sourcePressure=d.pressure;pairRate=opt.rate
     $('pairTake').hidden=false;$('pairApply').onclick()
     coneURL=URL.createObjectURL(new Blob([d.cone.output],{type:'audio/wav'}))
     $('coneAudio').src=$('coneWav').href=coneURL
     $('coneInfo').textContent=({free:'自由振动',sealed:'独立密闭箱',shared:'假设共用密闭腔'})[opt.speaker]+' · 估算声压 · 满幅 '+d.cone.scale.toFixed(2)+' Pa'
     $('coneTake').hidden=false
    }
    msg((opt.supplyB?'图 B 候选 V9 · ':'图 A V8 · ')+opt.rate/1000+' kHz · '+(opt.feedback2A?'图 2A · '+(opt.candidate2A?'候选':'原表')+' ×'+opt.ladderRatio+' · ':'基准 · ')+(frames/rate).toFixed(3)+' 秒 · 计算耗时 '+((performance.now()-start)/1000).toFixed(2)+' 秒 · '+d.edges+' 个主时钟上升沿 · 残差 '+d.peak.toExponential(2)+' A · 满幅 '+d.scale.toFixed(2)+' V')
    const g=$('takePlot').getContext('2d')
    g.fillStyle='#0a1920';g.fillRect(0,0,1200,240)
    for(let c=0;c<4;c++){
     const x=c<2?d.samples:d.trace,y=30+60*c
     g.fillStyle=c%2?'#f6c277':'#70ddc8';g.fillText(['SP2','SP1','CLK1','F1'][c],6,y)
     for(let j=0;j<1140;j++){
      let lo=Infinity,hi=-Infinity
      for(let i=Math.floor(j*solveFrames/1140);i<Math.floor((j+1)*solveFrames/1140);i++){
       const s=x[2*i+(c%2)],u=c<2?s/d.scale:s/opt.volts*2-1
       lo=Math.min(lo,u);hi=Math.max(hi,u)
      }
      g.fillRect(j+55,y-hi*25,1,Math.max(1,(hi-lo)*25))
     }
    }
   }
   const binary=Uint8Array.from(atob(KDD_WASM),c=>c.charCodeAt(0))
   for(const [,patch] of edits)for(const id in patch)opt[id]=first[id]
   const plan=circuitPlan(CAD,opt,transient)
   const timeline=events.map(([frame,key])=>[frame*multiplier,key])
   let previous=plan
   for(const [frame,patch] of edits){
    const next=circuitPlan(CAD,Object.assign(opt,patch),transient)
    const changes=controlChanges(previous,next)
    if(changes.length)timeline.push([frame*multiplier,changes])
    previous=next
   }
   timeline.sort((a,b)=>a[0]-b[0])
   worker.postMessage({binary,plan,frames:solveFrames,events:timeline})
  }catch(e){reset();msg(e.message)}
 }
 $('recordKeys').onclick=()=>{
  if(recording)return finish()
  if(!powered)return msg('请先接通电源')
  stopAll();$('takeAudio').pause();$('coneAudio').pause();recording=true;events=[];edits=[];begin=frames=0
  priorLevels='';$('takeLevels').textContent='';showEdges(null)
  lastCapture=null;$('capResult').hidden=true
  if(csvURL){URL.revokeObjectURL(csvURL);csvURL=null}
  $('recordKeys').textContent='结束并求解';$('renderKeys').disabled=true;$('abortKeys').disabled=false
  for(const k of ['demo','play','test'])$(k).disabled=true
  msg('等待第一次按键 · 再次点击结束并求解')
 }
 $('renderKeys').onclick=compute
 $('ampBuild').onchange=()=>{
  const board=$('boardAmp')
  if(board){board.value=$('ampBuild').value;board.onchange?.()}
 }
 $('abortKeys').onclick=()=>{reset();msg('已取消')}
 return {change,active:()=>recording,cancel:()=>{if(recording)reset()}}
}
const contacts=contactPanel()
