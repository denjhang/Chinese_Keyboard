const $=id=>document.getElementById(id),on=id=>$(id).classList.contains('on')
const held=new Map(),voices=new Map(),tune=Array(8).fill(0)
const groove=new Rhythm(beatData)
let ctx,proc,mode=0,last=33,oct=24,clock=0,plotted=''
function start(){
 if(!ctx){
  ctx=new AudioContext({sampleRate:48000})
  proc=ctx.createScriptProcessor(1024,0,1)
  proc.onaudioprocess=e=>mix(e.outputBuffer.getChannelData(0))
  proc.connect(ctx.destination)
 }
 ctx.resume()
}
function mix(out){
 if(!on('power')){out.fill(0);return}
 const vib=on('vib'),music=$('volume').value*.002,beat=$('level').value*.0018
 const quiet=on('mute')
 for(let i=0;i<out.length;i++){
  const speed=vib?1+.006*Math.sin(2*Math.PI*activeData.lfo[0]*clock):1
  let s=0
  for(const v of voices.values())s+=v(speed)
  const y=music*s+beat*groove.tick()
  out[i]=quiet?0:Math.max(-1,Math.min(1,y))
  clock+=1/48000
 }
}
function plot(){
 const r=activeData.keys[last]
 if(plotted===last+'-'+mode)return
 plotted=last+'-'+mode
 const c=$('scope').getContext('2d'),signals=r.signals[mode].slice(0,2)
 const peak=Math.max(...signals.flat().map(Math.abs)),target=params(last,mode).f
 $('read').textContent=note(last)+' · '+tones[mode]+'　'+(r.r/1000).toFixed(1)+' kΩ　'+r.hz.map((v,i)=>(i?'÷'+(1<<i):'主振')+' '+v.toFixed(2)+' Hz').join('　')+'　偏差 '+(1200*Math.log2(r.hz[2]/target)).toFixed(1)+' 音分'
 c.clearRect(0,0,1280,190);c.strokeStyle='#416157';c.lineWidth=1
 for(let i=0;i<1280;i+=64)c.strokeRect(i,0,64,190)
 for(let i=0;i<190;i+=38)c.strokeRect(0,i,1280,38)
 signals.forEach((a,i)=>{
  c.strokeStyle=i?'#94f7c9':'#f19e60';c.lineWidth=3;c.beginPath()
  a.forEach((x,j)=>c.lineTo(1280*j/a.length,95-84*x/peak));c.stroke()
 })
}
function update(clear=false){
 const direct=$('source').selectedIndex===1
 if(clear)voices.clear()
 const notes=banks.map(a=>a.find(k=>Array.from(held.values()).includes(k)))
 for(const k of voices.keys())if(!notes.includes(k))voices.delete(k)
 const labels=[]
 notes.forEach((k,g)=>{
  if(k===undefined){labels.push('B'+(g+1)+' —');return}
  const r=activeData.keys[k],ratio=on('equal')?params(k,mode).f/r.hz[2]:1
  if(!voices.has(k)){
   const v=activeVoice(RetroModule,48000,k,mode,tune,r,direct)
   voices.set(k,s=>v(s*ratio))
  }
  const hz=r.hz[2]*ratio*params(k,mode,direct?[]:tune).f/params(k,mode).f
  labels.push('B'+(g+1)+' '+note(k)+' '+hz.toFixed(1)+' Hz')
 })
 $('status').textContent=note(oct)+'　/　'+labels.join('　')
 Array.from($('keys').children).forEach((b,k)=>b.classList.toggle('on',voices.has(k)))
 Array.from($('tonesRow').children).forEach((b,i)=>b.classList.toggle('on',i===mode))
 plot()
}
function down(id,k){
 if(!on('power')||k>48)return
 start();last=k
 if(on('hold'))id='sticky'+k
 if(on('hold')&&held.has(id))held.delete(id)
 else held.set(id,k)
 update()
}
function up(id){if(held.delete(id))update()}
function clearKeys(){held.clear();update()}
let white=0
for(let k=0;k<49;k++){
 const b=document.createElement('button')
 b.title=note(k);b.setAttribute('aria-label',b.title)
 b.style.left=white*100/29+'%'
 if(b.title.includes('♯'))b.className='black'
 else {b.textContent=note(k);white++}
 b.onpointerdown=e=>{b.setPointerCapture(e.pointerId);down(e.pointerId,k)}
 b.onlostpointercapture=e=>up(e.pointerId)
 $('keys').append(b)
}
document.onkeydown=e=>{
 if(e.repeat||e.ctrlKey||e.altKey||e.metaKey)return
 const c=e.key.toLowerCase(),i='awsedftgyhujk'.indexOf(c)
 if(i>=0)down(e.code,oct+i)
 if(c===' '){e.preventDefault();clearKeys()}
 if(c==='z'||c==='x'){oct=Math.min(36,Math.max(0,oct+(c==='x'?12:-12)));update()}
}
document.onkeyup=e=>up(e.code)
window.onblur=clearKeys
for(const id of ['hold','power','vib','mute','equal'])$(id).onclick=()=>{
 $(id).classList.toggle('on')
 if(id==='power'||id==='hold')clearKeys()
 if(id==='power'&&!on(id))play(false)
 if(id==='equal')update(true)
}
tones.forEach((x,i)=>{
 const b=document.createElement('button');b.textContent=x;b.onclick=()=>{mode=i;update(true)}
 $('tonesRow').append(b)
})
tune.forEach((v,i)=>{
 const l=document.createElement('label'),b=document.createElement('input')
 l.textContent='B'+(1+(i>>1))+' · '+note(banks[i>>1].at(i%2?-1:0))
 b.type='range';b.min=-100;b.max=100;b.value=0
 b.oninput=()=>{tune[i]=+b.value;update(true)}
 l.append(b);$('trims').append(l)
})
$('reset').onclick=()=>{tune.fill(0);document.querySelectorAll('#trims input').forEach(b=>b.value=0);update(true)}
$('source').onchange=()=>update(true)
function saveDeck(lt){
 let s=activeData.keys[last].deck
 if(lt)s=s.replace('.end','.options threads=1 plotwinsize=0\n.end')
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob([s]));a.download='JDQ49A-'+note(last)+(lt?'-LTspice':'-ngspice')+'.cir';a.click()
 setTimeout(()=>URL.revokeObjectURL(a.href),1000)
}
$('save').onclick=()=>saveDeck(false)
$('lt').onclick=()=>saveDeck(true)
function play(flag){
 if(flag&&!on('power'))return
 if(flag)start()
 groove.setRunning(flag)
 $('play').classList.toggle('on',flag)
 $('play').textContent=flag?'■ 停止节奏':'▶ 启动节奏'
}
$('play').onclick=()=>play(!groove.running)
beatData.patterns.forEach(x=>$('pattern').add(new Option(x.name)))
function rhythmView(){
 const p=beatData.patterns[$('pattern').selectedIndex]
 groove.select($('pattern').selectedIndex)
 $('steps').replaceChildren()
 for(const mask of p.mask){
  const b=document.createElement('span')
  b.textContent=['·','●','◆','●◆'][mask]
  $('steps').append(b)
 }
 $('switchInfo').textContent=p.info
}
$('pattern').onchange=rhythmView
$('tempo').oninput=()=>{
 groove.speed(1-$('tempo').value/100)
 $('bpm').textContent=(groove.hz*30).toFixed(1)+' BPM'
}
rhythmView();$('tempo').oninput()
function refresh(){
 Array.from($('steps').children).forEach((b,j)=>b.classList.toggle('lit',groove.running&&groove.index===j))
 requestAnimationFrame(refresh)
}
refresh();update()
let viewer
$('assembly').ontoggle=()=>{
 if(viewer||!$('assembly').open)return
 viewer=assemblyViewer($('scene'),({layer,part})=>{
  const base=layer(-2),board=layer(0),manual=layer(2)
  const box=(g,c,p,s,label)=>part(g,'box',c,p,s,{label})
  box(base,0x74452d,[0,0,0],[13,.4,5],'底座')
  for(let i=0;i<4;i++){
   const x=-2.9+i*1.25
   box(board,0x27634a,[x,.4,-1.1],[1.2,.15,1.9],'B'+(i+1)+' · '+banks[i].length+' 键')
   for(let j=0;j<(i===3?6:8);j++)
    part(board,'cylinder',0x282828,[x-.4+j%4*.26,.62,-.8-Math.floor(j/4)*.5],[.098,.28],{label:'B'+(i+1)+' · 3DG201A · '+(j<2?'主振':'分频')})
  }
  box(board,0x996130,[2.7,.4,-1.1],[2.1,.15,1.9],'功放与稳压')
  box(board,0x387572,[-4.9,.4,-1.1],[2.3,.15,1.9],'节奏发生电路板')
  part(board,'cylinder',0xe2bc6b,[-4.9,.65,-1.3],[.3,.4],{label:'47 kΩ · 速度'})
  part(board,'cylinder',0x323232,[5,.5,-1.1],[1,.48],{label:'扬声器 · 8 Ω'})
  for(let i=0;i<6;i++)box(manual,0x302e2d,[-6+i%3*.55,.75,.65+Math.floor(i/3)*.8],[.42,.45,.54],'K'+(i+1))
  let n=0
  for(let k=0;k<49;k++){
   const black=note(k).includes('♯')
   box(manual,black?0x211e20:0xfff3d5,[-4.5+(n+(black?0:.5))*.37,black?.93:.65,black?.68:1.16],black?[.22,.25,1.45]:[.355,.35,2.4],note(k)+' · B'+(params(k,0).g+1))
   if(!black)n++
  }
 },o=>$('partName').textContent=o.label)
 $('split').oninput=()=>viewer.set($('split').value/100)
 $('split').oninput()
}
