from pathlib import Path
def update(f,fn):
 p=Path(f);p.write_text(fn(p.read_text(encoding='utf8')),encoding='utf8')
def engine(s):
 a=s.index('  if(pos===0&&calibrate)')
 b=s.index(' function timing',a)
 return (s[:a]+"""  return out
 }
 // Reduced-order K2 model. The two pulse inputs act on separate capacitor
 // states. Vbe and saturation are approximated, the RC values come from A.
 function gated(f,rate,count,events,phase=0,rail=9){
  const out=new Float32Array(count),env=new Float32Array(count)
  if(!['CHBUS','G','V8','V9'].every(linked)||rail<3)return {out,env}
  const dt=1/(rate*4),coef=(r,c)=>-Math.expm1(-dt/(value(r)*value(c)))
  const attack=coef('R44','C41'),leak=coef('R44','C43'),tail=coef('R48','C49')
  const ac=coef('R42','C41'),couple=coef('R101','C44'),feedback=coef('R102','C102')
  const bypass=coef('R103','C104'),edge=coef('R44','C42'),gate=coef('R49','C46')
  const r1=51000/value('R43'),r2=51000/value('R42')
  let trigger=0,index=0,en=0,slow=0,prev=0,base=0,collector=0,dc=0,lp=0,tone=0
  for(let i=0;i<count;i++){
   while(index<events.length&&events[index].sample<=i){
    let e=events[index++]
    trigger=e.down?1:.76
   }
   let sum=0
   for(let j=0;j<4;j++){
    trigger*=1-gate
    en+=(trigger-en)*(trigger>en?attack:leak)
    slow+=(trigger-slow)*(trigger>slow?gate:tail)
    let bits=Math.floor(16*((i+j*.25)*f/rate+phase))&15
    let a=bits&8?1:-1,b=bits&4?1:-1
    prev+=ac*(b-prev)
    let bias=(a*r1+(b-prev)*r2)*.45
    // Vary conduction angle with stored charge. No PWM wavetable.
    let drive=rail*(.16*en+.075*slow)
    let current=Math.max(0,Math.min(1,drive*(bias+1.15)-.56))
    base+=edge*(current-base)
    let signal=(base-.36*en)*(en+.4*slow)
    dc+=couple*(signal-dc)
    collector+=feedback*(signal-dc-collector)
    lp+=bypass*(collector-lp)
    tone+=Math.min(1,bypass*(.8+5*en))*(Math.tanh(5*(lp+.55*(collector-lp)))-tone)
    sum+=tone
   }
   env[i]=en;out[i]=sum*.25
  }
  return {out,env}
 }
"""+s[b:]).replace('taps,solve,timing','taps,solve,timing,gated').replace(',calibrate=true','')
update('engine.js',engine)
def app(s):
 s=s.replace("let powered=true","let gateVoices=new Set(),autoClock=false\nlet powered=true")
 s=s.replace("if(voice){let t=ctx.currentTime;","if(ctx)for(let x of gateVoices){x.g.gain.setTargetAtTime(0,ctx.currentTime,.012);x.s.stop(ctx.currentTime+.07)}\n if(voice){let t=ctx.currentTime;")
 s=s.replace("if(idx('mode')){root=n;if(!clock)chord()}","if(idx('mode'))root=n")
 s=s.replace("s.connect(g).connect(right);s.start();voice={s,g,lfo}","let dry=ctx.createGain();dry.gain.value=idx('mode')&&idx('tone')===0?.34:1;s.connect(g).connect(dry).connect(right);s.start();voice={s,g,lfo}\n if(idx('mode')&&!clock){rhythm(true);autoClock=true}\n else if(idx('mode')&&clock)chord({down:true},true)")
 a=s.index('function chord()')
 b=s.index('function tick()',a)
 s=s[:a]+"""function chord(ev,key=false){
 if(held<0||!circuit.linked('CHBUS'))return
 const f=freq(root),rate=ctx.sampleRate,t=ctx.currentTime
 let length=Math.round(Math.min(1.2,30/val('tempo')+.25)*rate)
 let src=ctx.createBufferSource(),g=ctx.createGain()
 let trace=circuit.gated(f,rate,length,[{sample:0,down:ev.down}],(t-phaseTime)*f,val('volts'))
 let buf=ctx.createBuffer(1,length,rate);buf.copyToChannel(trace.out,0)
 src.buffer=buf;g.gain.value=key?.18:.34
 g.gain.setTargetAtTime(0,t+length/rate-.035,.007)
 let v={s:src,g};gateVoices.add(v);src.onended=()=>gateVoices.delete(v)
 src.connect(g).connect(left);src.start()
}
"""+s[b:]
 s=s.replace("if(ev.chord)chord()","if(ev.chord)chord(ev)").replace("clearInterval(clock);clock=null","autoClock=false;clearInterval(clock);clock=null")
 s=s.replace("['tune','tone','mand','rc','lfo','vibrato','volts']","['tune','tone','mand','rc','lfo','vibrato','volts','mode']")
 s=s.replace(" sync();if(['tune'", " if(el.id==='mode'&&!idx('mode')&&autoClock)rhythm(false)\n sync();if(['tune'")
 s=s.replace(" const rail=circuit.supply", """ const ec=$('envelope'),g2=ec.getContext('2d')
 ec.width=2*w;ec.height=190;g2.scale(2,2)
 const rate=12000,N=Math.round(rate*30/val('tempo')),tr=[]
 for(let q=0;q<limit;q++){let ev=circuit.timing(k,q,1);if(ev.chord)tr.push({sample:N*q,down:ev.down})}
 let {out,env}=circuit.gated(f,rate,N*limit,idx('mode')?tr:[],0,powered?val('volts'):0)
 for(let q=0;q<limit;q++){g2.fillStyle='#88a49f';g2.fillText('Q'+q,q*w/limit+3,11)}
 for(let x=0;x<w;x++){
 let a=Math.floor(x*out.length/w),b=Math.floor((x+1)*out.length/w),peak=0
 for(let j=a;j<b;j++)peak=Math.max(peak,Math.abs(out[j]))
 g2.fillStyle='#69cbb0';g2.fillRect(x,56-peak*34,1,peak*68)
 g2.fillStyle='#ffbf68';g2.fillRect(x,56-env[a]*39,1,2)
 }
 const rail=circuit.supply""")
 return s
update('app.js',app)
update('index.html',lambda s:s.replace('<option>单指和弦','<option selected>单指和弦').replace('value=112','value=105').replace('id=acc type=range value=45','id=acc type=range value=68').replace('<p id=matrix></p>','<p id=matrix></p><small>K2 单指支路 · 一轮节拍　橙线为 C43 包络，绿色为输出峰值</small><canvas id=envelope style="height:95px"></canvas>').replace('单指模式由当前琴键控制分频伴奏','单指模式按住琴键可听节拍门控 · 主旋律与伴奏推子分别控制两条支路'))

