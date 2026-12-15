from pathlib import Path
def read(f):return Path(f).read_text(encoding='utf-8-sig')
def write(f,s):Path(f).write_text(s,encoding='utf8')
s=read('index.html')
if 'id=bench' not in s:
 s=s.replace('<button>图纸与飞线</button><button>实机对照</button>','<button>电路工作台</button>')
 s=s[:s.index('<section hidden>\n<div class=row><h2>接线索引')]+read('bench.html')+'\n'+s[s.index('<article id=controls>'):]
 s=s[:s.index('<script src=photos')]+'\n'.join('<script src="'+k+'.js"></script>' for k in 'three circuit copper drawing engine app model assembly3d bench'.split())+'</html>'
 s=s.replace('输出等效 RC','附加低通 RC').replace('min=20 max=300 value=65','min=0 max=300 value=0').replace('行为级仿真','CMOS 时序与 K4 节点求解')
 s=s.replace('按节拍提前复位','按 K3 的触点选择复位输出').replace('网页仅模拟分声道输出','功放为分声道近似。K4 采用电阻和电容的瞬态节点方程，主振荡器按选频抽头估算，未进行逐管 SPICE 求解')
 s=s.replace('<p id=calc></p>','<p id=calc></p><p id=matrix></p><div class=row><label>W5 颤音频率 <input id=lfo type=range min=3 max=10 step=.1 value=5.8></label><label>颤音深度 / 音分<input id=vibrato type=range min=0 max=45 value=0></label><label>电池电压 / V<input id=volts type=range min=0 max=10 step=.1 value=9></label><button id=mic>启用话筒输入</button></div><p id=rails></p>')
 write('index.html',s)
s=read('app.js')
if 'const resist=' in s:
 def replace(a,b,c):
  global s
  s=s[:s.index(a)]+c+s[s.index(b,s.index(a)):]
 replace('const resist=','const names=', '')
 replace('function freq','function release',"""function freq(n){return circuit.pitch(n,val('tune'))}
function wave(n,rate,count){
 return circuit.solve(n,rate,count,idx('tone'),val('tune'),val('rc'),circuit.supply(powered,val('volts')).V9)
}
""")
 s=s.replace('if(voice){let t=ctx.currentTime;', 'if(voice){let t=ctx.currentTime;voice.lfo.stop(t+.1);')
 s=s.replace('if(val(\'mand\')){let period=.25-.0018*val(\'mand\')',"""const lfo=ctx.createOscillator(),depth=ctx.createGain()
 lfo.frequency.value=val('lfo');depth.gain.value=circuit.linked('VIB')?val('vibrato'):0;lfo.connect(depth).connect(s.detune);lfo.start()
 if(val('mand')&&circuit.linked('PLUCK')&&circuit.linked('V8')){let period=1/(val('lfo')*(idx('tone')<3?2:1))""")
 s=s.replace("g.gain.exponentialRampToValueAtTime(.009,u+period)","g.gain.exponentialRampToValueAtTime(.26-.00251*val('mand'),u+period)").replace('voice={s,g}','voice={s,g,lfo}')
 replace('function chord()', 'function rhythm(on)',"""function chord(){
 if(!circuit.linked('CHBUS'))return
 for(let i of [0,4,7])hit(freq(root+i),.64,.15)
}
function tick(){
 const pos=idx('styleSel'),ev=circuit.timing(pos,step,idx('mode'))
 if(!['TEMPO','G','V9'].every(circuit.linked)||val('volts')<3){$('counter').textContent='时钟或供电中断';$('beat').textContent='';return}
 if(ev.drum)hit(1/(2*Math.PI*circuit.value('C71')*Math.sqrt(circuit.value('R74')*circuit.value('R75'))),.28,.58)
 if(ev.cym)hit(0,.21,.33,true)
 if(ev.chord)chord()
 $('beat').textContent=Array.from({length:ev.limit},(_,i)=>i===step?'🟠':'○').join(' ')
 $('counter').textContent='IC3 第 '+ev.pin+' 脚 · Q'+step+' 高　'+(ev.drum?'鼓':ev.cym?'镲':ev.chord?'和弦':'休止')+'　时钟 '+(val('tempo')/30).toFixed(2)+' Hz'
 step=(step+1)%ev.limit
}
""")
 replace(" $('calc').textContent=", "function sync()", """ const pos=idx('tone'),taps=circuit.taps(pos)
 $('calc').textContent='主振 '+(16*f).toFixed(1)+' Hz　÷16 → '+f.toFixed(2)+' Hz　|　四周期 '+(4000/f).toFixed(2)+' ms　|　K4.'+(pos+1)+' → '+CAD.parts.K4.nets[pos]+'　'+taps.map(p=>p.id+' '+p.value+'Ω').join(' + ')+(pos===5?' · C22 旁路':'')
 const k=idx('styleSel'),limit=circuit.timing(k,0,0).limit
 $('matrix').textContent='K3.'+(k+1)+' → Q'+limit+' 复位　'+Array.from({length:limit},(_,i)=>{let e=circuit.timing(k,i,idx('mode'));return 'Q'+i+' '+(e.down?'↓':e.events.map(j=>'DT'+j).join('')||'·')}).join('　')
 const rail=circuit.supply(powered,val('volts'))
 $('rails').textContent='电源 K1　'+rail.V9.toFixed(1)+' V　|　稳压支路估计 '+rail.V8.toFixed(1)+' V　|　W5 '+val('lfo')+' Hz　|　断开网络 '+([...circuit.open].join('、')||'无')
}
""")
 s=s.replace("if(ctx){right.gain.value=powered?val('main')/100:0;left.gain.value=powered?val('acc')/100:0}","if(ctx){let ok=powered&&val('volts')>=3&&circuit.linked('G')&&circuit.linked('V9');right.gain.value=ok?val('main')/100:0;left.gain.value=ok?val('acc')*val('volts')/900:0}")
 s=s.replace("'tune','tone','mand','rc'","'tune','tone','mand','rc','lfo','vibrato','volts'").replace("if(i>1)stopAll();if(i!==3)document.querySelector('video').pause();sync()","sync()")
 s=s.replace("window.onblur=stopAll", """window.onblur=stopAll
let microphone
$('mic').onclick=async()=>{
 if(microphone){microphone.getTracks().forEach(t=>t.stop());microphone=null;$('mic').textContent='启用话筒输入';return}
 try{
 audio();microphone=await navigator.mediaDevices.getUserMedia({audio:true})
 let amp=ctx.createGain();amp.gain.value=.12;ctx.createMediaStreamSource(microphone).connect(amp).connect(left)
 $('mic').textContent='关闭话筒'
 }catch(e){$('mic').textContent='话筒不可用 · 重试'}
}
""")
 write('app.js',s)

