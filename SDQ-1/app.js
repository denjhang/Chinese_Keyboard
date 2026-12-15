const $=id=>document.getElementById(id),all=s=>[...document.querySelectorAll(s)]
let ctx,player,meter,powered=true,flute=false,latch=false,timer,selected=0
const held=new Map(),cuts=new Set(),keys=[],letters='awsedftgyhujkolp;[\']'.slice(0,17)+'zxcvbnm,./12'
const stages=[
 ['键控',1,97,'29 个触点选择电阻链上的不同位置，改变主振荡频率。'],
 ['主振荡',19,16,'BG3、BG4 交叉耦合，1C3 与 1C4 交替充放电。'],
 ['一级分频',37,14,'BG5、BG6 将主频二分频，输出至 K1 的 a 端（长笛）。'],
 ['二级分频',51,14,'BG7、BG8 再二分频，输出至 K1 的 c 端（单簧管）。'],
 ['音色与音量',64,10,'K1 选择分频输出，W1 调节送入放大级的信号。'],
 ['功放',73,14,'BG9 驱动 BG10、BG11，输出至 8 Ω 扬声器。'],
 ['电源',87,9,'K2 控制 6 V 电源。1R10 与 D1–D4 给振荡器提供稳压。'],['颤音',4,15,'BG1、BG2 经 1R4 影响 1R9 与 1C5 的电压。断开此处可单听无颤音输出。']]
let refreshFlow
function selectStage(i){
 selected=i
 const [name,x,w,desc]=stages[i]
 $('detail').textContent=desc
 if(refreshFlow)refreshFlow()
 $('cut').textContent=cuts.has(i)?'重新接通':'模拟断开'
 all('#stages button').forEach((b,j)=>{b.className=i===j?'on':'';b.textContent=stages[j][0]+(cuts.has(j)?' ×':'')})
}
stages.forEach((s,i)=>{let b=document.createElement('button');b.onclick=()=>selectStage(i);$('stages').append(b)})
selectStage(1)
function audio(){
 if(!ctx){
 ctx=new AudioContext({sampleRate:48000})
 meter=ctx.createAnalyser();meter.fftSize=2048
 player=buildPlayer(ctx,meter)
 }
 if(ctx.state!=='running')ctx.resume()
}
const names='C C♯ D D♯ E F F♯ G G♯ A A♯ B'.split(' ')
let params=freshSP()
const fields=[
 ['r6','1R6 · kΩ',1e3,15,150],['rw1','1RW1 · kΩ',1e3,0,10],['rw2','1RW2 · kΩ',1e3,0,10],
 ['c3','1C3 · nF',1e-9,5,20],['c4','1C4 · nF',1e-9,2,12],['c13','1C13 · μF',1e-6,10,470],
 ['depth','颤音耦合 ×',1,0,3],['beta','BG9 · β',1,30,250]]
const extra=Object.keys(params).filter(k=>k!=='ladder'&&!fields.some(f=>f[0]===k))
for(const k of extra){
 const v=params[k],cap=k.startsWith('c')&&k!=='contact'
 const [scale,unit]=cap?(v<1e-8?[1e-12,'pF']:[1e-6,'μF']):k.startsWith('beta')?[1,'β']:k.startsWith('d')||['supply','sat','vbe'].includes(k)?[1,'V']:[1,'Ω']
 const label=({supply:'K2 / J',contact:'触点',load:'扬声器',beta10:'BG10',beta11:'BG11',sat:'VCEsat',vbe:'VBE',w1:'W1'})[k]||'1'+k.toUpperCase()
 const limits=({contact:[0,1000],supply:[4.5,6.5],sat:[.05,.3],vbe:[.5,.8]})[k]||[v*.2/scale,v*3/scale]
 fields.push([k,label+' · '+unit,scale,...limits])
}
function edit(input,fn){
 input.oninput=()=>{if(input.value!==''&&input.validity.valid){fn(+input.value);update()}}
 input.onchange=sync
}
for(const [id,title,unit,min,max] of fields){
 const label=document.createElement('label')
 label.textContent=title
 const input=document.createElement('input')
 Object.assign(input,{type:'number',id,min,max,step:'any'})
 label.append(input);$(extra.includes(id)?'more':'params').append(label)
 edit(input,v=>params[id]=v*unit)
}
const keyName=n=>names[(55+n)%12]+(Math.floor((55+n)/12)-1)
keysForProbe()
function keysForProbe(){
 for(let i=0;i<29;i++)$('probe').add(new Option(keyName(i),i))
 $('probe').value=14
 for(let i=0;i<28;i++)$('res').add(new Option('2R'+(i+1),i))
}
function sync(){
 for(const [id,,unit] of fields)$(id).value=+(params[id]/unit).toFixed(6)
 $('ohm').value=params.ladder[+$('res').value]
}
sync()
$('res').onchange=()=>{sync();update()}
edit($('ohm'),v=>params.ladder[+$('res').value]=v)
$('probe').onchange=()=>{if(held.has('test'))held.set('test',+$('probe').value);update()}
$('listen').onclick=()=>{const playing=held.has('test');silence();if(!playing)press('test',+$('probe').value)}
$('acoustic').onchange=()=>update()
$('compare').onclick=()=>{silence();$('probe').value=5;press('test',5)}
function update(){
 const n=held.size?Math.max(...held.values()):undefined,key=n??+$('probe').value
 const volume=+$('vol').value/100
 const e=new SDQ.Engine(params,key,flute,volume,48000,[...cuts])
 const {chain,a,b,hz,freq,v,lfo}=e.model
 const sp=spiceMode(),row=sp?readSP(key,flute,params,volume):null
 const wasm=$('backend').value==='wasm'
 const board=wasm?sdqRealtime({...params,depth:cuts.has(7)?0:params.depth},key,flute,volume,SDQ):null
 let measured=0,measuredHz=0
 if(wasm&&powered&&!e.off&&volume){
   const y=new RetroVoice(RetroModule,board,48000).fill(new Float32Array(6000))
   let sq=0,sum=0,first=0,last=0,count=0
   for(let i=1200;i<y.length;i++){
     sq+=y[i]*y[i];sum+=y[i]
     if(y[i]>0&&y[i-1]<=0){if(!count)first=i;last=i;count++}
   }
   if(count>1){measuredHz=48000*(count-1)/(last-first);measured=Math.sqrt(sq/4800-(sum/4800)**2)}
 }
 const rms=powered?(sp?(row?.rms||0):wasm?measured:SDQ.measure(e)):0
 const live=powered&&volume>0&&!e.off&&e.valid&&rms>.00001,play=live&&n!==undefined
 const actual=sp?(row?.freq||0):wasm?measuredHz:e.edges?freq*(flute?e.first.edges/e.edges:e.second.edges/Math.floor(e.edges/2)):0
 $('benchVol').value=$('vol').value
 $('results').textContent=[(n===undefined?'试算 ':'按下 ')+keyName(key)+' 键',chain+' Ω','稳压 '+v.toFixed(2)+' V',
 '颤音 '+(e.lfoOn&&params.depth?lfo.hz.toFixed(2)+' Hz':'关'),'定时 '+(a*1e6).toFixed(1)+' / '+(b*1e6).toFixed(1)+' μs',
 '主频 '+hz.toFixed(1)+' Hz','K1 '+(live?actual:0).toFixed(1)+' Hz','负载 '+rms.toFixed(3)+' V RMS · '+(1000*rms*rms/params.load).toFixed(1)+' mW'].join('　')
 if(!live)$('results').prepend('信号中断或过弱 · 前级为参考值　')
 if(wasm){
   const ref=offlineBank[2*key+Number(flute)]
   $('results').textContent=['WASM',keyName(key)+' 键',chain+' Ω','过零测频 '+actual.toFixed(1)+' Hz','负载 '+rms.toFixed(3)+' V RMS','默认 SPICE 对照 '+ref.freq.toFixed(1)+' Hz / '+ref.rms.toFixed(3)+' V'].join('　')
 }
 if(sp){
   $('results').textContent=!powered?'电源断开':row?['ngspice 41',row.source,keyName(key)+' 键',chain+' Ω','主频 '+row.hz.toFixed(1)+' Hz','K1 '+actual.toFixed(1)+' Hz','负载 '+rms.toFixed(3)+' V RMS · '+(1000*rms*rms/params.load).toFixed(1)+' mW',row.cycles+' 个周期'].join('　'):'参数已改变。请在本机版重算当前键，或恢复电路使用预计算波形。'
 }
 $('path').textContent=(key===28?'全旁路':key===27?'接入 2R1':'接入 2R1 至 2R'+(28-key))+'　当前电阻'+(+$('res').value<28-key?'参与定时':'已旁路')
 keys.forEach((b,i)=>b.classList.toggle('down',n===i&&powered))
 $('note').textContent=n===undefined?'待机':keyName(n)+' 键 · '+actual.toFixed(1)+' Hz'
 $('state').textContent=$('tone').textContent+'　'+(!powered?'电源断开':!live?'信号中断':play?actual.toFixed(1)+' Hz':'静音')
 $('knob').style.background='conic-gradient(from '+($('vol').value*2.7-135)+'deg,#ddd 5deg,#222 6deg,#111)'
 if(studio&&!$('viewport').closest('section').hidden)studio.draw()
 refreshFlow?.()
 if(!ctx)return
 const args=play?(sp?{pcm:row.pcm,gain:row.gain}:wasm?{wasm:RetroBytes,board}:[params,key,flute,volume,[...cuts]]):null
 player.then(send=>send(args,$('acoustic').checked))
}
function press(id,n){$('refAudio').pause();audio();held.delete(id);held.set(id,n);update()}
function release(id){if(!latch&&held.delete(id))update()}
function silence(){clearInterval(timer);held.clear();update()}
let whites=0
for(let i=0;i<29;i++){
 const black=names[(55+i)%12].includes('♯'),b=document.createElement('button')
 b.className=black?'dark':'';b.textContent=letters[i].toUpperCase()
 b.style.left=(whites-(black?.31:0))*100/17+'%';b.style.width=(black?.62:1)*100/17+'%'
 if(!black)whites++
 b.onpointerdown=e=>{e.preventDefault();if(b.hasPointerCapture(e.pointerId))b.releasePointerCapture(e.pointerId);press(e.pointerId,i)}
 b.onpointerenter=e=>{if(e.buttons&&held.has(e.pointerId))press(e.pointerId,i)}
 $('bed').append(b);keys.push(b)
}
window.onpointerup=window.onpointercancel=e=>release(e.pointerId)
window.onblur=silence
window.onkeydown=e=>{
 if(['INPUT','SELECT'].includes(e.target.tagName)&&e.target.type!=='range')return
 if(e.ctrlKey||e.altKey||e.metaKey||e.repeat)return
 if(e.code==='Space'){e.preventDefault();silence();return}
 const i=letters.indexOf(e.key.toLowerCase())
 if(i>=0&&!$('scope').hidden)press(e.code,i)
}
window.onkeyup=e=>release(e.code)
$('stop').onclick=silence
$('hold').onclick=()=>{latch=!latch;$('hold').classList.toggle('on',latch);if(!latch)silence()}
$('tone').onclick=$('switch').onclick=()=>{flute=!flute;$('tone').textContent=flute?'长笛':'单簧管';update()}
$('power').onclick=()=>{powered=!powered;$('power').textContent=powered?'电源 通':'电源 断';$('power').classList.toggle('on',powered);silence()}
$('demo').onclick=()=>{
 silence();let j=0;const seq=[5,7,9,10,12,14,16,17,16,14,12,10,9,7,5]
 function step(){if(j===seq.length){silence();return}press('demo',seq[j++])}
 step();timer=setInterval(step,310)
}
$('test').onclick=()=>{const active=held.has('test');silence();$('probe').value=14;if(!active)press('test',14)}
$('cut').onclick=()=>{if(cuts.has(selected))cuts.delete(selected);else cuts.add(selected);selectStage(selected);update()}
$('reset').onclick=()=>{cuts.clear();params=defaultsForMode();$('solveStatus').textContent='';sync();selectStage(selected);update()}
$('benchVol').oninput=()=>{$('vol').value=$('benchVol').value;$('vol').oninput()}
const dial=$('knob').firstElementChild
dial.oninput=()=>{$('vol').value=dial.value;update()}
$('vol').oninput=()=>{dial.value=$('vol').value;update()}
all('nav button').forEach((b,i)=>b.onclick=()=>{
 all('main,section').forEach((p,j)=>p.hidden=i!==j)
 if(i===1)refreshFlow()
 all('nav button').forEach((v,j)=>v.classList.toggle('on',i===j))
 $('scope').hidden=i===2
 if(i===3)showAssembly()
 if(i===2)silence();else document.querySelector('video').pause();$('refAudio').pause()
})
const g=document.querySelector('#scope canvas').getContext('2d'),data=new Float32Array(2048)
function draw(){
 g.clearRect(0,0,1200,120);g.fillStyle='#224043'
 for(let x=0;x<1200;x+=60)g.fillRect(x,0,1,120)
 for(let y=0;y<120;y+=30)g.fillRect(0,y,1200,1)
 if(meter)meter.getFloatTimeDomainData(data)
 let k=1;while(k<800&&!(data[k-1]<0&&data[k]>=0))k++
 g.strokeStyle='#64d9c1';g.lineWidth=2;g.beginPath()
 for(let x=0;x<1200;x++)g.lineTo(x,60-data[k+x]*190)
 g.stroke();requestAnimationFrame(draw)
}
$('refAudio').onplay=silence
const paintStage=mountFlow()
refreshFlow=()=>{
 if($('schematic').closest('section').hidden)return
 const key=held.size?Math.max(...held.values()):+$('probe').value
 const vol=+$('vol').value/100
 const custom=spiceMode()?solved.get(signature(key,flute,params,vol))?.flow:null
 const changed=cuts.size>0||(!custom&&JSON.stringify(params)!==JSON.stringify(defaultsForMode()))
 paintStage(selected,key,flute,powered,changed,(held.size?'按下 ':'试算 ')+keyName(key),custom,params,vol)
}
connectSP();update();draw()
$('exportNet').onclick=()=>{
 const key=held.size?Math.max(...held.values()):+$('probe').value
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob([netlist(params,key,flute,+$('vol').value/100,$('format').value)],{type:'text/plain'}))
 a.download=$('format').value+'-SDQ-1-key'+(key+1)+'-'+(flute?'a':'c')+'.cir'
 a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)
}
