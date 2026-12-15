from pathlib import Path
def read(f):return Path(f).read_text(encoding='utf8')
def write(f,s):Path(f).write_text(s,encoding='utf8')
def edit(f,a,b):write(f,read(f).replace(a,b))
edit('analysis/prep.py','KDD*/*.pdf','实物与图纸/*.pdf')
edit('photos.js','KDD3786','实物与图纸')
edit('assembly.py','external=[]',"""mod('CL1','LIN LINPUT')
mod('R96','MA LINPUT')
mod('R97','LINPUT LV')
mod('Q45','CE CG2 G')
mod('R49','CHORD CG2')
external=[]""")
s=read('schematic.py').split("image=Image.open('A.png')")[0]
s=s.replace("Path('circuit.js')",'''from components import enrich
enrich(model)
Path('circuit.js')''')
write('schematic.py',s)
s=read('bench.js')
s=s[:s.index(' function drawing()')]+s[s.index(' function shape('):]
s=s.replace('if(view===4)sheet=netSheet(parts,current,net)','if(view===4||view===0)sheet=netSheet(parts,current,net,view===0)').replace('view===4?sheet.svg:view===0?drawing():','(view===4||view===0)?sheet.svg:').replace('if(view===4){[cx','if(view===4||view===0){[cx')
s=s.replace(' let wire=wires.find',""" $('info').innerHTML+='<details><summary>仿真参数 · SI 单位</summary><p>'+p.params.source+'</p>'+Object.entries(p.params).filter(([k,x])=>typeof x==='number').map(([k,x])=>'<label style="display:block">'+k+' <input style="width:112px" type=number step=any data-param="'+k+'" value="'+x+'"></label>').join('')+'</details>'
 for(let input of $('info').querySelectorAll('[data-param]'))input.onchange=()=>{let k=input.dataset.param;if(input.valueAsNumber>0)p.params[k]=input.valueAsNumber;else input.value=p.params[k]}
 let wire=wires.find""").replace('p.value=value;','p.value=value;p.params[t==="R"?"ohm":"F"]=circuit.value(p.id);')
s=s.replace(' function cabling(){',""" function cabling(){
 if(!flip&&!hidden)return CAD.jumpers.map(j=>'<g><title>'+j.id+' · '+j.ref+' · 端点估位</title>'+path('M'+j.points.map(([x,y])=>pos('R',[x,y])).join(' '),'#141e19',11)+path('M'+j.points.map(([x,y])=>pos('R',[x,y])).join(' '),j.color,7)+'</g>').join('')""")
write('bench.js',s)
s=read('symbols.js').replace('parts,part,net){','parts,part,net,moduleView=false){').replace('p=>p.nets.includes(net)','p=>moduleView?p.block===part.block:p.nets.includes(net)').replace("net+'   ·   '","(moduleView?part.block+'   /   ':'')+net+'   ·   '")
for a,b in zip('164b4b 25474b 125f5d faf5e5 5c817e 527571 e4eae2 f7f3e4 078575 ffedd0 fffdf3 d6691d b4c9c1 e66719 234c51 eff4e9 204241 728987'.split(),'a7e6de e3f0f5 55d6bf 152c39 608597 6e9caa 203747 09151f 42d6bc 303336 102432 ffb558 294858 ffb558 9ad6db 1f3a49 b3e2ec 91afc1'.split()):s=s.replace('#'+a,'#'+b)
s=s.replace("let half=Math.ceil", """const roles={IC1:'CKA ENA A1 A2 A3 A4 RSTA VSS CKB ENB B1 B2 B3 B4 RSTB VDD',IC2:'1A 1Y 2A 2Y 3A 3Y VSS 4Y 4A 5Y 5A 6Y 6A VDD',IC3:'Q5 Q1 Q0 Q2 Q6 Q7 Q3 VSS Q8 Q4 Q9 CO INH CLK RST VDD'}
 let half=Math.ceil""").replace("out+=line('M'+(Math.sign(a)*53)", """if(roles[id])out+=label(Math.sign(a)*32,b+4,roles[id].split(' ')[j],10)
 out+=line('M'+(Math.sign(a)*53)""").replace('label(0,5,p.id,20)','label(0,5,p.id,13)').replace("if(s===net){","if(s===net){").replace("out+=dot(a,b,4","out+=line('M'+a+' '+b+(a?'h'+Math.sign(a)*12:'v12'))+dot(a,b,4")
s=s.replace("else if(t==='S'||t==='K')", """else if(t==='B')out+=line('M-31 0H-5M5 0H31M-5 -24V24M5 -12V12')+label(-17,-19,'+')
 else if(t==='T')out+=line('M-31 0H-21q5 -20 10 0t10 0t10 0t10 0H31M-22 15H22M-22 20H22')
 else if(t==='S'||t==='K')""")
write('symbols.js',s)
s=read('assembly3d.js').replace(' for(let p of parts){',""" for(let original of parts){
 let p=original
 if(p.photoOffset){
 const [dx,dy]=p.photoOffset
 p={...p,pads:p.pads.map(([x,y])=>[x+dx,y+dy])}
 }""")
s=s.replace(' const harness=',""" const jumpers=CAD.jumpers.map(j=>{
 const knots=j.points.map(([x,z,h])=>V(x+positions.R[0],h,z+positions.R[1]))
 const curve=new T.CatmullRomCurve3(knots)
 const o=mesh(new T.TubeGeometry(curve,52,j.bare?1.9:4.3,10,false),j.color,j.bare?.72:.08)
 o.name=j.id;o.userData.front=true
 return o
 })
 const harness=""").replace(' leads.forEach((o,i)=>{o.visible=el<0',' jumpers.forEach(o=>o.visible=!hide&&el>=0)\n leads.forEach((o,i)=>{o.visible=!hide&&el<0')
write('assembly3d.js',s)
s=read('index.html').replace('<script src="drawing.js"></script>','').replace('A 图线条已矢量化，点击元件可查看独立的逻辑端子。图上省略的 RK3–36 和 SK3–36 在下方展开。','原理图根据网表分模块绘制，点击端子追踪同名网络。PCB 使用纸图位置，3D 中 IC1 依据实物移至两推子之间，背面铜箔仍为纸图版。绿色正面短跨线按照片拟合，落点未经测通。')
s=s.replace('<script src="bench.js">','<script src="transient.js"></script>\n<script src="bench.js">')
write('index.html',s)
s=read('verify-model.cjs').replace("read('drawing.js')+';'+",'').replace(',ink','').replace('assert(ink.length>100000)',"assert(!scripts.includes('drawing.js'))").replace('if(obj.userData.net){',"""if(obj.userData.front)for(let j=0;j<p.count;j++)assert(p.getY(j)>0)
 if(obj.userData.net){""")
write('verify-model.cjs',s)
edit('package_model.py',"['Organ-ABC.wav',","['components.py','test-transient.cjs','Organ-ABC.wav',")

