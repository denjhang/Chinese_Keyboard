const $=s=>document.getElementById(s),val=s=>+$(s).value,idx=s=>$(s).selectedIndex
function options(id,list){$(id).replaceChildren(...list.map(t=>new Option(t,t)))}
options('tone',['风琴','黑管','小号','双簧管','短笛','弦乐'])
options('styleSel',['探戈','迪斯科','摇摆舞','进行曲 4/4','圆舞曲','进行曲 2/4'])
const names='C C♯ D D♯ E F F♯ G G♯ A A♯ B'.split(' ')
let ctx,held=-1,last=21,base=12,clock=false,step=0,seq=null
let powered=true,lamps=[false,false],microphone=null,micGain=null
let scopeData=null,scopeHistory=[]
const depressed=new Map()
function contactInput(source,n){
 if(n===undefined){
  if(!depressed.delete(source))return
 }else{
  if(!powered||n<0||n>36||depressed.get(source)===n)return
  depressed.set(source,n)
 }
 const down=[...new Set(depressed.values())].map(i=>37-i).sort((a,b)=>a-b)
 const action=down.length>1?{keys:down}:down[0]||0
 if(contacts.change(action)){
  held=down.length?37-down[0]:-1
  if(held>=0)last=held
  $('status').textContent=down.length?'REC · SK'+down.join('+'):'REC'
 }else if(liveCircuit.active())liveCircuit.change(action)
 else if(action)liveCircuit.start(action)
}
function power(on){
 if(!on)contacts.cancel()
 powered=on;stopAll();$('power').classList.toggle('on',on);$('power').textContent=on?'电源 ON':'电源 OFF'
 $('power').value=String(on)
 for(const id of ['test','play','demo','mic'])$(id).disabled=!on
 if(!on&&microphone)$('mic').click()
 sync()
}
$('power').onclick=()=>power(!powered)
$('styleSel').selectedIndex=5
function audio(){
 if(!ctx)ctx=new AudioContext()
 ctx.resume()
}
function release(n=held){
 if(n!==held)return
 if(contacts.active()){contacts.change(0);held=-1;$('status').textContent='REC';return}
 liveCircuit.change(0)
 $('test').textContent='保持 A 音'
}
function note(n){
 if(!powered||!Number.isInteger(n)||n<0||n>36)return
 if(contacts.change(37-n)){last=held=n;$('status').textContent='REC · SK'+(37-n);return}
 if(!liveCircuit.active())liveCircuit.start(37-n)
 else liveCircuit.change(37-n)
}
function stopped(){
 clock=false;step=0;seq=null;lamps=[false,false];held=-1
 $('beat').textContent='';$('counter').textContent='时钟停止'
 $('play').textContent='▶ 启动伴奏';$('test').textContent='保持 A 音';$('demo').textContent='▶ 试听'
 scopeData=null;scopeHistory=[];draw()
}
function stopAll(){depressed.clear();if(liveCircuit.active())liveCircuit.stop();else stopped()}
$('play').onclick=()=>liveCircuit.active()?stopAll():liveCircuit.start()
$('stop').onclick=stopAll
$('test').onclick=()=>{if(held>=0){depressed.clear();release()}else{note(21);if(held===21)$('test').textContent='松开 A 音'}}
$('demo').onclick=()=>{
 if(seq)return stopAll()
 stopAll()
 const keys=[12,16,19,21,19,16,14,9,12,14,16,19,17,14,12,12]
 note(keys.shift())
 if(liveCircuit.active()){seq=keys;$('demo').textContent='Ⅱ 停止试听'}
}
// Each frame comes from an accepted circuit block, including the actual 4017 outputs.
function liveFrame(d){
 clock=true;$('play').textContent='Ⅱ 停止电路'
 const next=d.state,changed=step!==next
 step=next
 $('beat').textContent='Q'+step
 $('counter').textContent='IC3 第 '+[3,2,4,7,10,1,5,6,9,11][step]+' 脚 · CLK3 '+d.clk.toFixed(2)+' V'
 scopeData=d
 scopeHistory.push([d.hc,d.ce])
 if(scopeHistory.length>160)scopeHistory.shift()
 if(changed&&seq){
  if(seq.length)liveCircuit.change(37-seq.shift())
  else return stopAll()
 }
 if(!$('scope').closest('section').hidden)draw()
}
function draw(){
 const c=$('scope'),w=c.clientWidth;if(!w)return
 c.width=w*2;c.height=460
 const g=c.getContext('2d');g.scale(2,2)
 const d=scopeData
 for(let j=0;j<20;j++){g.fillStyle='#334042';g.fillRect(j*w/20,0,1,230)}
 if(d){
  const n=d.trace.length/2
  ;['CLK1','F1','左端','右端'].forEach((name,j)=>{
   g.strokeStyle=j<2?'#efbd77':'#7dd8be';g.fillStyle=g.strokeStyle;g.fillText(name,3,30+55*j);g.beginPath()
   for(let i=0;i<n;i++){
    const v=j<2?d.trace[2*i+j]/Math.max(1,d.v9)*2-1:d.volts[2*i+j-2]/6
    g.lineTo(60+(w-60)*i/(n-1),27+55*j-18*v)
   }
   g.stroke()
  })
 }else{g.fillStyle='#efbd77';g.fillText('按键启动整机电路，等待节点采样',12,40)}
 $('calc').textContent=d?'25 ms · CLK1、F1、V9−LSP、V9−RSP · '+d.rate+' Hz 采样，超出奈奎斯特频率的波形会混叠':'当前无实时波形'
 const k=idx('styleSel'),limit=circuit.timing(k,0,0).limit
 $('matrix').textContent='K3.'+(k+1)+' → Q'+limit+' 复位 · K4.'+(idx('tone')+1)+' · '+circuit.taps(idx('tone')).map(p=>p.id+' '+p.value+'Ω').join(' + ')
 const ec=$('envelope'),g2=ec.getContext('2d')
 ec.width=2*w;ec.height=190;g2.scale(2,2)
 for(let j=0;j<2;j++){
  g2.strokeStyle=j?'#69cbb0':'#ffbf68';g2.beginPath()
  scopeHistory.forEach((row,i)=>g2.lineTo(w*(160-scopeHistory.length+i)/160,90-row[j]*8))
  g2.stroke()
 }
 $('rails').textContent=d?'V9 '+d.v9.toFixed(3)+' V · V8 '+d.v8.toFixed(3)+' V · C43 '+d.hc.toFixed(2)+' V · C49 '+d.ce.toFixed(2)+' V':'等待工作点'
}
function sync(){
 $('bpm').textContent=((val('tempo')-50)/1.5).toFixed(0)+'%'
 $('oct').textContent='C'+(base/12+3)
 if(micGain)micGain.gain.value=powered?.12*val('acc')/100:0
 draw()
}
for(const el of document.querySelectorAll('#controls select,input:not(#zoom)'))el.oninput=sync
sync();stopped()
const keys='awsedftgyhujk'
window.onkeydown=e=>{if(e.repeat||e.ctrlKey||e.altKey||e.target.matches('input:not([type=range]),textarea,select'))return
 let k=e.key.toLowerCase(),i=keys.indexOf(k)
 if(k==='z'||k==='x'){base=Math.max(0,Math.min(24,base+(k==='x'?12:-12)));sync()}
 if(i>=0)contactInput('key:'+k,base+i)
 if(k==='escape')stopAll()}
window.onkeyup=e=>contactInput('key:'+e.key.toLowerCase())
window.onblur=()=>{if(contacts.active())contacts.change(0);stopAll()}
$('mic').onclick=async()=>{
 if(microphone){microphone.getTracks().forEach(t=>t.stop());microphone=null;micGain?.disconnect();micGain=null;$('mic').textContent='启用话筒直通';return}
 try{
 audio();const stream=await navigator.mediaDevices.getUserMedia({audio:true})
 if(!powered||liveCircuit.active()){stream.getTracks().forEach(t=>t.stop());return}
 microphone=stream;micGain=ctx.createGain();sync();ctx.createMediaStreamSource(stream).connect(micGain).connect(ctx.destination)
 $('mic').textContent='关闭话筒'
 }catch(e){$('mic').textContent='话筒不可用 · 重试'}
}

document.querySelectorAll('nav button').forEach((b,i)=>b.onclick=()=>{
 document.querySelectorAll('section').forEach((s,j)=>s.hidden=i!==j)
 document.querySelectorAll('nav button').forEach(t=>t.classList.toggle('on',b===t))
 $('controls').hidden=i>1;sync()
})
window.addEventListener('resize',draw)
