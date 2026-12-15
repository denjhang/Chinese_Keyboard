let ctx,processor,mode=0,oct=24,last=24,clock=0
const pressed=new Map(),voices=new Map(),tune=Array(10).fill(0)
const on=b=>b.classList.contains('on')
const records=new Map(activeData.keys.map(x=>[x.key,x]))
if(records.size<49){
 src.selectedIndex=2
 src.options[0].disabled=src.options[1].disabled=true
}
const player=(k,m)=>{
 const i=src.selectedIndex
 if(i<2)return activeVoice(RetroModule,48000,k,m,tune,records.get(k),i===1)
 return i===2?voice(RetroModule,48000,k,m,tune):sample(k,m)
}
let plotted=''
function plot(){
 const d=records.get(last)
 if(!d||plotted===last+'-'+mode)return
 plotted=last+'-'+mode
 const a=d.signals[mode],c=scope.getContext('2d')
 const peak=Math.max(.001,...a.slice(0,2).flat().map(Math.abs))
 const rms=Math.sqrt(a[1].reduce((s,x)=>s+x*x,0)/a[1].length)
 readout.textContent=note(last)+' · '+tones[mode]+'　等效键阻 '+(d.r/1000).toFixed(2)+' kΩ　'+
  d.hz.map((h,i)=>(i?'÷'+(1<<i):'主振')+' '+h.toFixed(2)+' Hz').join('　')+'　负载 '+rms.toFixed(3)+' V RMS'
 c.clearRect(0,0,1200,240)
 c.strokeStyle='#46635b';c.lineWidth=1
 for(let x=0;x<=1200;x+=60)c.strokeRect(x,0,60,240)
 for(let y=0;y<240;y+=40)c.strokeRect(0,y,1200,40)
 a.slice(0,2).forEach((arr,i)=>{
  c.beginPath();c.lineWidth=3;c.strokeStyle=i?'#76e6c6':'#ffaf60'
  arr.forEach((v,j)=>c.lineTo(j*1200/arr.length,120-v*105/peak))
  c.stroke()
 })
}
function sample(k,m){
 const a=new Int16Array(Uint8Array.from(atob(samples[k*4+m]),x=>x.charCodeAt(0)).buffer)
 const period=48000/params(k,m).f
 let i=0
 return speed=>{
  const v=a[Math.floor(i)]/12000
  i+=speed
  if(i>=a.length)i-=Math.floor(4500/period)*period
  return v
 }
}
let low=0,low2=0
const alpha=1-Math.exp(-2*Math.PI*cutoff/48000)
reference.onchange=()=>{low=low2=0;update()}
function mix(out){
 const ref=reference.checked
 const trem=on(vib),gain=vol.value*.0014
 const lfo=src.selectedIndex<2?activeData.lfo[0]:5.2
 if(!on(power)||openLoad.checked){out.fill(0);low=low2=0;return}
 for(let i=0;i<out.length;i++){
  const speed=trem?1+.006*Math.sin(2*Math.PI*lfo*clock):1
  let y=0
  for(const v of voices.values())y+=v(speed*(ref?refHz/440:1))
  if(ref){
   low+=alpha*(y-low)
   low2+=alpha*(low-low2)
   y=low2
  }
  out[i]=gain*y
  clock+=1/48000
 }
}
function update(rebuild=false){
 const active=banks.map(a=>a.find(k=>[...pressed.values()].includes(k))).filter(k=>k!==undefined)
 if(rebuild)voices.clear()
 for(const k of voices.keys())if(!active.includes(k))voices.delete(k)
 for(const k of active)if(!voices.has(k))voices.set(k,player(k,mode))
 plot()
 Array.from(keys.children).forEach((b,i)=>b.classList.toggle('on',voices.has(i)))
 Array.from(modes.children).forEach((b,i)=>b.classList.toggle('on',mode===i))
 statusLine.textContent='C'+(oct/12+2)+'　/　'+(active.map(k=>{
  const p=params(k,mode,src.selectedIndex%2?[]:tune)
  if(src.selectedIndex===1)p.f=records.get(k).hz[2]
  return 'B'+(p.g+1)+' '+note(k)+' '+(p.f*(reference.checked?refHz/440:1)).toFixed(1)+' Hz'
 }).join('　')||'—')
}
function down(id,k){
 if(!on(power)||k>48)return
 if(!ctx){
  ctx=new AudioContext({sampleRate:48000})
  processor=ctx.createScriptProcessor(1024,0,1)
  processor.onaudioprocess=e=>mix(e.outputBuffer.getChannelData(0))
  processor.connect(ctx.destination)
 }
 ctx.resume()
 last=k
 if(on(hold)&&pressed.has('h'+k))pressed.delete('h'+k)
 else pressed.set(on(hold)?'h'+k:id,k)
 update()
}
function up(id){pressed.delete(id);update()}
function silence(){pressed.clear();update()}
let white=0
for(let k=0;k<49;k++){
 const b=document.createElement('button')
 b.style.left=white*100/29+'%'
 b.title=note(k);b.setAttribute('aria-label',b.title)
 if(b.title.includes('♯'))b.className='black'
 else {white++;b.textContent=b.title}
 b.onpointerdown=e=>{b.setPointerCapture(e.pointerId);down(e.pointerId,k)}
 b.onlostpointercapture=e=>up(e.pointerId)
 keys.append(b)
}
document.onkeydown=e=>{
 if(e.repeat||e.ctrlKey||e.altKey)return
 const c=e.key.toLowerCase(),i='awsedftgyhujk'.indexOf(c)
 if(i>=0)down(e.code,oct+i)
 if(c===' ')silence()
 if(c==='z'||c==='x'){oct=Math.min(36,Math.max(0,oct+(c==='x'?12:-12)));update()}
}
document.onkeyup=e=>up(e.code)
window.onblur=silence
for(const b of [hold,vib,power])b.onclick=()=>{b.classList.toggle('on');if(b!==vib)silence()}
tones.forEach((name,i)=>{
 const b=document.createElement('button')
 b.textContent=name;b.onclick=()=>{mode=i;update(true)};modes.append(b)
})
tune.forEach((_,i)=>{
 const label=document.createElement('label'),b=document.createElement('input')
 label.textContent='1W'+(i+1)+' · '+note(banks[i>>1].at(i%2?-1:0))
 b.type='range';b.min=-50;b.max=50;b.value=0
 b.oninput=()=>{tune[i]=Number(b.value);update(true)}
 label.append(b);document.getElementById('trim').append(label)
})
reset.onclick=()=>{tune.fill(0);document.querySelectorAll('#trim input').forEach(b=>b.value=0);update(true)}
src.onchange=()=>update(true)
function saveDeck(second){
 const a=document.createElement('a')
 let s=src.selectedIndex<2?records.get(last).deck:deck(last)
 if(second)s=s.replace('.end','.options threads=1 plotwinsize=0\n.end')
 a.href=URL.createObjectURL(new Blob([s]));a.download='JDQ49-'+note(last)+(second?'-LTspice':'-ngspice')+'.cir';a.click()
 setTimeout(()=>URL.revokeObjectURL(a.href),1000)
}
save.onclick=()=>saveDeck(false)
ltSave.onclick=()=>saveDeck(true)
for(const id of ['BV1L5rjBVEzP','BV1YGimBjEXD','BV1Btg46NExx','BV1sSto6VEXv'])film.add(new Option(id,id+'.mp4'))
film.onchange=()=>document.querySelector('video').src=film.value
film.onchange()
update()
let viewer
structure.ontoggle=()=>{
 if(!structure.open||viewer)return
 viewer=assemblyViewer(scene,({layer,part})=>{
  const base=layer(-2),board=layer(0),manual=layer(2.2)
  const box=(p,c,pos,size,label)=>part(p,'box',c,pos,size,{label})
  box(base,0x633e2c,[0,0,0],[13,.4,5],'木质底座')
  box(board,0x306849,[-2,.36,-1.15],[5.8,.18,2],'五组音源 · 1BG1–1BG40')
  box(board,0xa06030,[2.45,.36,-1.15],[2.65,.18,2],'电源与功放')
  part(board,'cylinder',0x363438,[5,.5,-1.1],[1,.48],{label:'扬声器 · 8 Ω'})
  for(let i=0;i<10;i++)part(board,'cylinder',0xeac565,[.35-(i>>1)*1.13,.63,i%2?-1.7:-.7],[.24,.25],{label:'1W'+(i+1)+' · '+note(banks[i>>1].at(i%2?-1:0))})
  box(manual,0xd1cbbf,[-5.5,.55,1.15],[1.7,.45,2.35],'控制面板')
  for(let i=0;i<4;i++)box(manual,0x29272a,[-6.1+i*.38,.88,1.1],[.23,.25,.6],'K'+(i+1))
  let n=0
  for(let k=0;k<49;k++){
   const black=note(k).includes('♯')
   box(manual,black?0x251f20:0xfff3d5,[-4.5+(n+(black?0:.5))*.37,black?.93:.65,black?.68:1.16],
    black?[.22,.25,1.45]:[.355,.35,2.4],note(k)+' · B'+(params(k,0).g+1))
   if(!black)n++
  }
 },o=>info.textContent=o.label)
 split.oninput=()=>viewer.set(split.value/100)
}
