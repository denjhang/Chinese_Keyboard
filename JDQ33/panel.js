function plot(data,f,sr,divisor=params33.div[tone]){
 const g=scope.getContext('2d'),master=f*divisor
 g.clearRect(0,0,1200,180)
 g.strokeStyle='#385447';g.lineWidth=1;g.beginPath()
 for(let i=0;i<=1200;i+=60){g.moveTo(i,0);g.lineTo(i,180)}
 for(let j=0;j<=180;j+=45){g.moveTo(0,j);g.lineTo(1200,j)}
 g.stroke();g.beginPath();g.strokeStyle='#ffd370';g.lineWidth=3
 const peak=data.reduce((s,y)=>Math.max(s,Math.abs(y)),.01)
 for(let x=0;x<1200;x++)g.lineTo(x,90-80*data[Math.floor(4*x*sr/f/1200)]/peak)
 g.stroke()
 const rms=Math.sqrt(data.reduce((s,v)=>s+v*v,0)/data.length)
 flow.textContent='BG4 → BG6 → BG8 → BG10　'+[1,2,4,8].map(d=>(master/d).toFixed(1)).join(' → ')+' Hz　·　'+rms.toFixed(3)+' V RMS'
}
function netlist(lt){
 let s=template33.replace('key 17','key '+(last+1)).replace(/RK(\d+) reg (tap\d+) .*/g,(_,n,t)=>'RK'+n+' reg '+t+' '+(!fault.checked&&+n===last+1?'0.02':'1e12'))
 s=s.replace(/RK_(\d) (y\d+) top .*/g,(_,n,y)=>'RK_'+n+' '+y+' top '+(activeTones.has(+n-2)||(activeTones.has(0)&&+n===3)?'0.02':'1e12'))
 if(bassDown)s=s.replace('RW4a top',bass33.branch+'RW4a top')
 s=s.replace(/RW1 w b4 .*/,'RW1 w b4 '+(engine.selectedIndex?8700:tuning.value))
 if(lt)s=s.replace('bypass=0','threads=1 plotwinsize=0').replace('.end','.save v(c4) v(c6) v(c8) v(c10) v(speaker)\n.end')
 return s
}
function download(lt){
 const link=document.createElement('a')
 link.href=URL.createObjectURL(new Blob([netlist(lt)],{type:'text/plain'}))
 link.download='JDQ33-'+(last+1)+'-'+(tone+1)+(lt?'-LT':'-ng')+'.cir'
 link.click();setTimeout(()=>URL.revokeObjectURL(link.href),1000)
}
deck.onclick=()=>download(false);ltdeck.onclick=()=>download(true)
const refresh=refreshTone
vibrato.onchange=refresh
const videos=document.querySelectorAll('video')
jumpA.onclick=()=>{videos[0].currentTime=181.55}
jumpB.onclick=()=>{videos[1].currentTime=20}
jumpBass.onclick=()=>{videos[0].currentTime=388}
compare.onclick=()=>{
 if(!on||fault.checked)return
 init()
 for(const i of [1,2]){
   const node=ctx.createBufferSource()
   const data=realtime33(15,i,ctx.sampleRate,.75,{reference:!!engine.selectedIndex,trim:+tuning.value}).sound
   node.buffer=ctx.createBuffer(1,data.length,ctx.sampleRate)
   node.buffer.copyToChannel(data.map((v,j)=>v*(i===1?.7:.18)*Math.min(1,j/240,(data.length-j)/480)),0)
   node.connect(out);node.start()
 }
}
engine.onchange=()=>{tuning.disabled=!!engine.selectedIndex;ohms.value=(engine.selectedIndex?8700:tuning.value)+' Ω';refresh()}
tuning.oninput=()=>{ohms.value=tuning.value+' Ω';refresh()}
fault.onchange=keep.onchange=()=>play()
viewer=assemblyViewer(stage,build33,p=>{partInfo.value=p.label+'　'+p.info})
spread.oninput=()=>viewer.set(spread.value/100)
reset.onclick=()=>{spread.value=45;viewer.set(.45);viewer.reset()}
const preview=realtime33(17,0,48000,.2)
plot(preview.sound,preview.frequency,48000)
