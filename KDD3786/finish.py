from pathlib import Path
def read(f):return Path(f).read_text(encoding='utf8')
def write(f,s):Path(f).write_text(s,encoding='utf8')
def edit(f,a,b):
 s=read(f)
 assert a in s,a
 write(f,s.replace(a,b))
s=read('components.py')
s=s[:s.index(" def wire")]+""" # Native 2778 x 2084 image coordinates. Fit local DIP pitch and skew.
 def route(chip,points,colour='#48794c'):
  a=chip==1
  ox,oy=(680,630) if a else (1020,630)
  cx,cy,px,py,scale,skew=(549,275,852,214,.72,.07) if a else (651,475,1609,200,.64,.01)
  xyz=[[round(px-(x-cx+skew*(y-cy))*scale,1),round(py-(y-cy)*scale,1),z] for x,y,z in points]
  model['jumpers'].append(dict(id='JP'+str(len(model['jumpers'])+1),board='R',face='front',ref='主板正面右侧.png' if a else '主板-正面左侧.png',other=['两板正面一览.png','主板正面.png','主板背面左侧 (2).png' if a else '主板背面右侧.png'],pixels=[[x+ox,y+oy] for x,y,z in points],points=xyz,bare=colour=='#bbb8a5',color=colour,confidence='多视角几何配准，网络待测通'))
 route(1,[(421,165,6),(430,175,28),(498,219,58),(576,232,61),(639,201,38),(650,164,6)])
 route(1,[(645,265,6),(626,259,24),(565,273,45),(494,335,46),(505,426,29),(553,473,23),(598,486,6)])
 route(1,[(600,205,6),(591,215,33),(526,298,52),(550,414,38),(621,512,19),(631,524,6)])
 route(1,[(223,424,6),(245,420,15),(335,426,19),(403,403,17),(525,422,17),(579,430,6)])
 route(3,[(674,72,6),(688,83,17),(699,156,16),(667,327,6)],'#282625')
 route(3,[(726,101,6),(708,107,23),(689,207,29),(705,334,26),(750,451,6)])
 route(3,[(754,174,6),(734,179,22),(720,262,19),(732,374,6)])
 route(3,[(417,213,6),(427,237,23),(455,380,31),(400,593,6)])
 route(3,[(363,332,6),(365,361,16),(362,595,15),(347,636,6)])
 route(3,[(813,76,5),(816,87,12),(818,172,11),(811,188,5)],'#bbb8a5')
"""+s[s.index(' for i,p in parts.items():'):]
write('components.py',s)
edit('index.html','<script src="bench.js"></script>','<script src="bench.js"></script><script src="measure.js"></script>')
edit('export-glb.cjs',' else if(m.userData.net)',' else if(m.userData.front)save(m.geometry,m.material.color,m.matrixWorld,leads,m.name+" · 元件面")\n else if(m.userData.net)')
edit('assembly3d.js','focus(p){let {x,y}=shape(p);','focus(p){let {x,y}=shape(p);if(p.photoOffset){x+=p.photoOffset[0];y+=p.photoOffset[1]}')
edit('assembly3d.js','o.name=j.id;o.userData.front=true',"""o.name=j.id;o.userData.front=true
 for(const [x,z] of [j.points[0],j.points.at(-1)]){
 const u=x+positions.R[0],w=z+positions.R[1]
 const pin=mesh(new T.CylinderGeometry(2,2,22,10),0xb2babe,.8)
 pin.position.set(u,-2,w);pin.userData.joint=true
 const joint=mesh(new T.SphereGeometry(5.8,12,9),0xbec6c9,.75)
 joint.position.set(u,-13,w);joint.scale.y=.72;joint.userData.joint=true
 }""")
edit('assembly3d.js','[4,32,4]','[4,32,4]')
edit('transient.js','dt/d.F+d.ESR)])','dt/d.F+d.ESR),d.ESR])')
edit('measure.js','setTimeout(()=>{','setTimeout(async()=>{')
edit('measure.js','result=transient(CAD,{','result=await solveOffline(CAD,{')
edit('measure.js',"volts:val('volts')","volts:$('volts')?val('volts'):CAD.parts.B1.params.V")
edit('measure.js','function measurements()',"""function solveOffline(data,options){
 return new Promise((resolve,reject)=>{
 const src=transient.toString()+';onmessage=e=>{try{postMessage(transient(...e.data))}catch(e){postMessage({error:e.message})}}'
 const url=URL.createObjectURL(new Blob([src],{type:'text/javascript'}))
 const worker=new Worker(url)
 function done(){worker.terminate();URL.revokeObjectURL(url)}
 worker.onmessage=e=>{done();if(e.data.error)reject(Error(e.data.error));else resolve(e.data)}
 worker.onerror=e=>{done();reject(Error(e.message))}
 worker.postMessage([data,options])
 })
}
function measurements()""")
edit('package_model.py','with ZipFile(\'KDD3786-model.zip\',\'w\'',"""with open('jumpers.csv','w',encoding='utf-8-sig',newline='') as f:
 w=csv.writer(f)
 w.writerow(['编号','面','主照片','起点像素','终点像素','复核照片','路径 XYZ（板内 X、纵坐标、高度）','状态'])
 for j in data['jumpers']:w.writerow([j['id'],j['face'],j['ref'],j['pixels'][0],j['pixels'][-1],','.join(j['other']),j['points'],j['confidence']])
with ZipFile('KDD3786-model.zip','w'""")
edit('package_model.py',"['components.py',","['jumpers.csv','components.py',")
edit('bench.js',"if(!flip&&!hidden)return CAD.jumpers","if(!flip&&!hidden)return CAD.jumpers")
edit('bench.js',"$('peers').innerHTML=", """if(p.id==='IC1'||p.id==='IC3')$('info').innerHTML+='<details><summary>元件面短跨线 · 原照片像素</summary>'+CAD.jumpers.filter(j=>j.ref.includes(p.id==='IC1'?'右侧':'左侧')).map(j=>'<p>'+j.id+' · '+j.ref+'<br>'+j.pixels[0]+' → '+j.pixels.at(-1)+'<br>'+j.confidence+'</p>').join('')+'</details>'
 $('peers').innerHTML=""")

