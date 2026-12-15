// Keep the cone velocity history across Web Audio blocks, including voltage monitoring.
function startWorker(){
 let m,fs,frames,key=0,plan,previous,probes
 onmessage=({data:d})=>{
  try{
   if(d.plan){
    plan=d.plan;previous=[0,0];key=0
    m=makeBoard(new WebAssembly.Module(d.binary),d.plan)
    fs=d.plan.setup[1];frames=Math.round(.025*fs)
    probes=['V9','V8','HC','CE','CLK3',...Array.from({length:10},(_,j)=>'S'+j)].map(n=>plan.outer.indexOf(n))
    m.reducePitch(1)
    postMessage({ready:true})
   }else if(d.pull){
    const t=performance.now()
    const out=new Float32Array(frames*2)
    const voltsOut=new Float32Array(frames*2),trace=new Float32Array(frames*2)
    let pos=0
    function advance(end){
     const n=end-pos
     if(!n)return
     const addr=m.render(n)
     if(!addr)throw Error('节点求解未收敛')
     const volts=new Float64Array(m.memory.buffer,addr,n*2)
     voltsOut.set(volts,pos*2)
     trace.set(new Float64Array(m.memory.buffer,m.probes(),n*2),pos*2)
     const pressure=plan.speakers.length?radiatedPressure(new Float64Array(m.memory.buffer,m.cones(),n*2),plan,previous):null
     const source=d.pressure&&pressure?pressure:volts
     for(let k=0;k<source.length;k++){
      if(!Number.isFinite(source[k]))throw Error('异常输出电压')
      out[pos*2+k]=source[k]/(source===volts?6:2)
     }
     pos=end
    }
    for(const [offset,k] of d.contacts||[[0,d.key]]){
     if(!Number.isInteger(offset)||offset<pos||offset>=frames)throw Error('触键时间超出缓冲区')
     advance(offset)
     if(Array.isArray(k)){
      for(const branch of k)if(!m.controlG(...branch))throw Error('控制器端子不匹配')
      continue
     }
     if(key!==k){key=k;m.press(key)}
    }
    advance(frames)
    const [v9,v8,hc,ce,clk,...q]=probes.map(i=>m.voltage(i))
    const state=q.indexOf(Math.max(...q))
    postMessage({out,volts:voltsOut,trace,v9,v8,hc,ce,clk,state,rate:fs,ms:performance.now()-t,beat:d.beat.map(i=>m.voltage(i)),key,reduced:m.pitchReduced()},[out.buffer,voltsOut.buffer,trace.buffer])
   }
  }catch(e){postMessage({error:e.message})}
 }
}
// Keep the spacing of queued contacts even when initialization or a solve
// takes longer than one block. Carry overflow in integer sample positions.
function contactBlock(pending,now,rate,size){
 const changes=[]
 if(!pending.length)return changes
 const first=pending[0]
 const base=first[2]??Math.max(0,size+Math.round((first[0]-now)*rate/1000))
 let cursor=0
 while(pending.length){
  const event=pending[0]
  const offset=Math.max(cursor,base+Math.round((event[0]-first[0])*rate/1000))
  if(offset>=size){event[2]=offset-size;break}
  pending.shift()
  changes.push([offset,event[1]])
  cursor=offset+1
 }
 return changes
}
// Times in seconds on the AudioContext clock. Only move the next source;
// never shorten, resample, repeat or discard a solved block.
function liveQueue(){
 const costs=[]
 let end=null,gaps=0,silence=0,penalty=0
 return (now,duration,cost,adaptive=true)=>{
  costs.push(cost)
  if(costs.length>20)costs.shift()
  let excess=0,peak=0,total=0
  for(const t of costs){
   total+=t
   excess=Math.max(0,excess+t-duration)
   peak=Math.max(peak,excess)
  }
  const slow=costs.length>=8&&total>1.04*duration*costs.length
  const late=end!==null&&end<now+.004
  if(late)penalty=Math.min(.065,penalty+.020)
  else penalty=Math.max(0,penalty-.0005)
  const floor=costs.length<8&&total>=duration*costs.length ? .080 : .065
  const target=adaptive?Math.min(.140,Math.max(floor,duration+.014+peak+penalty)):.080
  const lead=(!adaptive||slow) ? .065 : end===null ? (cost>duration ? .065 : .040) : Math.max(.065,target-duration)
  const start=end===null||late?now+lead:end
  if(late){gaps++;silence+=start-end}
  end=start+duration
  return {start,end,target,gaps,silence,slow}
 }
}
function livePanel(){
 const host=document.createElement('article')
 host.innerHTML=`<div class="row between"><b>整机电路演奏 · WASM</b>
 <div class=row><select id=liveRate><option value=9600>9.6 kHz</option><option value=12000>12 kHz</option><option value=24000>24 kHz</option><option value=48000>48 kHz</option></select>
 <button id=liveSwitch>启动电路试听</button></div></div>
 <label><input type=checkbox id=liveAdaptive checked>按最近 20 块耗时调节缓冲</label>
 <small>取消勾选可恢复固定 80 ms 队列。持续过载时仍会断流。空档为排程间隔估计，不含设备延迟。</small>
 <div class=row><label>试听负载 <select id=liveDriver><option value=resistor>8 Ω 电阻基准</option><option value=free>动圈 · 自由振动</option><option value=sealed>动圈 · 独立密闭箱</option><option value=shared>动圈 · 共用密闭腔（假设）</option></select></label>
 <label>监听 <select id=liveMonitor disabled><option value=volts>扬声器端电压</option><option value=pressure>估算声压</option></select></label></div>
 <p>负载切换会重算工作点。动圈模式下可在演奏中切换监听，保留电路状态。声压按轴向 1 米估算，扬声器及箱体参数未实测。两种监听响度不同，请先调低音量。</p>
 <p>支持多指和电脑键盘同时按键。多个触点共用一条选频电阻链和一个主振荡器，松开高音键可听到仍按着的低音键。</p>
 <p id=liveStat>直接按键即可启动整机求解。松键后节奏继续，点击全部停止可关闭。自动试听随 4017 状态推进。</p>
 <details><summary>实时计算范围</summary><p>按键时先求解 Q12、Q13 的导通区间，再按 C13 充放电方程和反馈电压推进。其余电路逐步求解。低采样率会限制高频，算力不足会断流。切换音色、节奏、伴奏方式和移动电位器保留电路状态。改变电压或元件值会重新初始化。支持 BJ3、BJ6、PLUCK、MELODY 断路求解，其他断线会停止演奏。话筒为独立直通。精细对照请使用下方 48 或 192 kHz 离线录制。</p></details>`
 if(typeof liveCost!=='undefined'){
  host.innerHTML+='<details><summary>演奏求解速度与误差 · 16 组对照</summary>'+
   '<p>固定 Organ 第 21 键，8 Ω 负载，C91 为 0.5 µF，采用 C13 分段求解。比较 500 ms 内 20 个音频块。限幅指逐结牛顿限幅，细分指 Q91 脉冲细分。表中是开发机测试记录。</p>'+
   '<div style="overflow:auto"><table style="white-space:nowrap;font-variant-numeric:tabular-nums"><thead><tr><th>kHz</th><th>限幅</th><th>细分</th><th>主板迭代</th><th>ME 误差 mV</th><th>左 / 右 RMS 偏差 %</th><th>耗时 ms</th><th>超时块</th></tr></thead><tbody>'+
   liveCost.map(([sr,n,p,it,e,l,r,t,late])=>'<tr>'+[sr/1000,n?'开':'关',p?'开':'关',it,Math.round(1000*e),l.toFixed(2)+' / '+r.toFixed(2),Math.round(t),late+'/20'].map(v=>'<td>'+v+'</td>').join('')+'</tr>').join('')+
   '</tbody></table></div><small>相对 ngspice，ME 取七次 VIB 上升后约 2 ms 的最大绝对偏差。两路差分电压 RMS 取 100 至 400 ms。单块计算超过 25 ms 计为超时，未计浏览器播放开销。</small></details>'
 }
 if(typeof clockPortRuns!=='undefined'){
  host.innerHTML+='<details><summary>CLK1 · 松键相位验证</summary><p>实时降阶时，R16 后的 CLK1 用晶体管轨迹的高、低相均值估计。低相松键后可能出现一次回升。下表为固定 Organ 试验，每键取 480 个独立松键时刻。每格按降阶 / 完整求解排列。</p>'+
   '<div style="overflow:auto"><table><thead><tr><th>键</th><th>低相均值 V</th><th>高相均值 V</th><th>首帧回升次数</th></tr></thead><tbody>'+
   clockPortRuns.map(({key,current,full})=>'<tr><td>SK'+key+'</td>'+['lowMean','highMean','events'].map(k=>'<td>'+[current,full].map(o=>o[k].toFixed(k==="events"?0:3)).join(' / ')+'</td>').join('')+'</tr>').join('')+
   '</tbody></table></div><small>9.6 kHz · 图 2A 候选键阻 · 松键时刻分布受采样间隔影响。完整求解使用同一电路模型，未测实机 CLK1。</small></details>'
 }
 $('stage').after(host)
 let worker=null,url,timer,queue=new Set(),rate,beat,pressed=0,ms=0,count=0,hadTake=false
 const status=s=>$('liveStat').textContent=s
 const pending=[]
 let adjust
 function stop(why){
  clearTimeout(timer);worker?.terminate();worker=null
  if(url)URL.revokeObjectURL(url);url=null
  for(const s of queue)s.stop()
  queue.clear();pressed=0;held=-1;lamps=[false,false]
  $('liveRate').disabled=false;$('liveSwitch').textContent='启动电路试听'
  for(const k of ['recordKeys','demo','play','test','mic'])$(k).disabled=!powered
  $('renderKeys').disabled=!hadTake
  $('status').textContent='READY'
  if(typeof stopped==='function')stopped()
  status(why||'电路已停止。按键可重新启动。')
 }
 function start(key=0){
  if(contacts.active()||!$('abortKeys').disabled)return status('请先结束按键录制或计算')
  if(!powered||val('volts')<3||!supportedCuts(CAD,circuit.open))return status('请检查供电和断线状态')
  if(microphone)return status('请先关闭话筒')
  hadTake=!$('renderKeys').disabled
  if(worker)return
  try{audio()}catch(e){return status('音频设备不可用 · '+e.message)}
  rate=val('liveRate');pressed=key;held=key?37-(key.keys?.[0]??key):-1
  if(key){last=held;$('status').textContent='WASM · SK'+(key.keys?.join('+')??key)}
  pending.length=0
  if(key)pending.push([performance.now(),key,0])
  count=ms=0
  const schedule=liveQueue()
  let requestTime=0
  const opt={rate,mode:idx('mode'),style:idx('styleSel'),tone:idx('tone'),volts:val('volts'),W1:val('main'),W2:val('acc'),W3:(val('tempo')-50)/1.5,W4:val('mand'),W5:(val('lfo')-3)/.07}
  opt.speaker=$('liveDriver').value
  opt.supplyB=!!$('supplyB')?.checked
  opt.transportIS=$('transportIS')?.checked?'gate':false
  opt.localNewton=!!$('localNewton')?.checked
  opt.pulseRefine=!!$('pulseRefine')?.checked
  opt.cuts=[...circuit.open]
  try{
   if($('feedback2A')?.checked){
    opt.feedback2A=true
    opt.candidate2A=$('candidate2A').checked
    opt.feedbackValues=CAD.feedback2A.branches.map(r=>Number($('fb'+r.ref).value))
    opt.ladderRatio=Number($('ladderRatio').value)
   }
   const plan=circuitPlan(CAD,opt,transient)
   let lastPlan=plan
   adjust=()=>{
    const at=performance.now()
    const next=circuitPlan(CAD,{...opt,mode:idx('mode'),style:idx('styleSel'),tone:idx('tone'),
     W1:val('main'),W2:val('acc'),W3:(val('tempo')-50)/1.5,W4:val('mand'),W5:(val('lfo')-3)/.07},transient)
    const changes=controlChanges(lastPlan,next)
    if(changes.length)pending.push([at,changes])
    lastPlan=next
   }
   beat=['LG','LR'].map(n=>plan.outer.indexOf(n))
   const code=makeBoard.toString()+';'+radiatedPressure.toString()+';('+startWorker.toString()+')()'
   url=URL.createObjectURL(new Blob([code],{type:'text/javascript'}))
   const w=worker=new Worker(url)
   $('liveRate').disabled=true;$('liveSwitch').textContent='停止电路'
   for(const k of ['renderKeys','mic'])$(k).disabled=true
   status('计算静态工作点…')
   const pull=()=>{
    if(worker!==w)return
    const changes=contactBlock(pending,performance.now(),rate,Math.round(rate*.025))
    requestTime=performance.now()
    w.postMessage({pull:true,contacts:changes,beat,pressure:$('liveMonitor').value==='pressure'})
   }
   w.onerror=e=>{if(worker===w)stop('计算失败 · '+e.message)}
   w.onmessage=({data:d})=>{
    if(worker!==w)return
    if(d.error)return stop('计算停止 · '+d.error)
    if(d.ready)return pull()
    const len=d.out.length/2,buf=ctx.createBuffer(2,len,rate)
    for(let c=0;c<2;c++){
     const arr=buf.getChannelData(c)
     for(let k=0;k<len;k++)arr[k]=d.out[k*2+c]
    }
    const src=ctx.createBufferSource()
    src.buffer=buf;src.connect(ctx.destination);queue.add(src)
    src.onended=()=>queue.delete(src)
    const now=ctx.currentTime
    const slot=schedule(now,len/rate,(performance.now()-requestTime)/1000,$('liveAdaptive').checked)
    src.start(slot.start)
    lamps=d.beat.map(x=>x>1)
    if(typeof liveFrame==='function')liveFrame(d)
    if(worker!==w)return
    ms+=d.ms;count++
    if(count===1||count%10===0)status('电路输出 · '+(opt.cuts.length?opt.cuts.join('、')+' 断路 · ':'')+(pressed?'SK'+(pressed.keys?.join('+')??pressed)+(d.reduced?' · C13 分段求解':' · 完整主振'):'松键')+' · 每 25 ms 计算 '+(ms/count).toFixed(1)+' ms · 队列 '+Math.round((slot.end-now)*1000)+' ms · 目标 '+Math.round(slot.target*1000)+' ms · 断流 '+slot.gaps+' 次 · 空档 '+Math.round(slot.silence*1000)+' ms'+(slot.slow?' · 持续过载，建议降低采样率':''))
    if(count>=40)ms=count=0
    const wait=slot.end-ctx.currentTime-slot.target
    if(wait<=0)pull()
    else timer=setTimeout(pull,wait*1000)
   }
   w.postMessage({plan,binary:Uint8Array.from(atob(KDD_WASM),c=>c.charCodeAt(0))})
  }catch(e){stop(e.message)}
 }
 function change(n){
  if(!worker)return false
  if(n!==pressed)pending.push([performance.now(),n])
  pressed=n;held=n?37-(n.keys?.[0]??n):-1
  if(n)last=held
  $('status').textContent=n?'WASM · SK'+(n.keys?.join('+')??n):'WASM'
  return true
 }
 $('liveSwitch').onclick=()=>{if(worker){if(typeof depressed!=='undefined')depressed.clear();stop()}else start()}
 $('liveDriver').addEventListener('change',()=>{
  const passive=$('liveDriver').value==='resistor'
  $('liveMonitor').disabled=passive
  if(passive)$('liveMonitor').value='volts'
  if(worker){const k=pressed;stop();start(k)}
 })
 for(const id of ['tone','mode','styleSel','main','acc','mand','tempo','lfo']){
  const update=()=>{if(worker)try{adjust()}catch(e){stop(e.message)}}
  $(id).addEventListener('input',update)
  $(id).addEventListener('change',update)
 }
 for(const id of ['volts','supplyB','transportIS','localNewton','pulseRefine','feedback2A','candidate2A','ladderRatio',...CAD.feedback2A.branches.map(r=>'fb'+r.ref)]){
  $(id).addEventListener('change',()=>{if(worker){const k=pressed;stop();start(k)}})
 }
 return {start,change,active:()=>!!worker,stop,rebuild(){if(worker){const k=pressed;stop();start(k)}}}
}
const liveCircuit=livePanel()
