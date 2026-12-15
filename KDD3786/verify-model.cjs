const fs=require('fs'),assert=require('assert'),vm=require('vm')
const read=f=>fs.readFileSync(f,'utf8')
{
 const {parts,gatePhoto:g,wires}=JSON.parse(read('KDD3786.json'))
 const terminals=new Map()
 for(const p of Object.values(parts))if(p.gateMount){
  assert.equal(p.gateMount.pads.length,p.nets.length)
  p.gateMount.pads.forEach((xy,i)=>terminals.set(p.id+'.'+(i+1),[xy,p.nets[i]]))
 }
 assert.equal(terminals.size,27)
 assert(parts.C91.gateMount.pads[1][1]<parts.C91.gateMount.pads[0][1])
 terminals.set('@PLUCK',[wires.find(w=>w.net==='PLUCK').M,'PLUCK'])
 assert.equal(g.routes.length,16)
 for(const r of g.routes){
  for(const i of [0,1])assert.deepEqual(terminals.get(r.pins[i]),[r.points.at(-i),r.net])
  for(let j=1;j<r.points.length;j++){
   const [a,b]=r.points[j-1],[x,y]=r.points[j],dx=x-a,dy=y-b
   for(const [key,[[u,v],net]] of terminals)if(net!==r.net){
    const t=Math.max(0,Math.min(1,((u-a)*dx+(v-b)*dy)/(dx*dx+dy*dy)))
    assert(Math.hypot(u-a-t*dx,v-b-t*dy)>10,key+' near '+r.pins)
   }
  }
 }
}
{
 const {parts:{R11:r},external}=JSON.parse(read('KDD3786.json'))
 const m=r.rearMount
 assert.equal(+r.value,51)
 assert.deepStrictEqual(r.nets,['V9','V8'])
 assert.deepStrictEqual(m.pads,[[639,473],[534,476]])
 const [x,y]=external.find(a=>a.source==='SP1'&&a.pin===1).photoEnd
 assert(Math.hypot(x-m.pads[0][0],y-m.pads[0][1])<24)
 assert(m.origin[1]>510&&m.depth>17&&m.pads[1][0]<m.origin[0]&&m.origin[0]<m.pads[0][0])
}
{
 const sp=JSON.parse(read('KDD3786.json')).external.filter(a=>a.source==='SP1')
 assert.deepStrictEqual(sp.map(a=>[a.net,a.end,a.photoEnd,a.photoColor]),[
  ['V9',[778,84],[660,474],'#d82a7b'],['RSP',[706,107],[738,444],'#863d30']])
 for(const a of sp){
  assert.equal(new Set(a.observations.map(o=>o.file)).size,4)
  for(const o of a.observations)for(const pt of [o.pad,o.terminal].filter(Boolean))
   assert(pt.every((v,i)=>v>=0&&v<o.frame[i]))
 }
}
{
 const {parts,jumpers,rhythmPhoto:r}=JSON.parse(read('KDD3786.json'))
 const project=([x,y],m)=>[0,1].map(i=>m[0][i]*x+m[1][i]*y+m[2][i])
 const dist=([x,y],[a,b])=>Math.hypot(x-a,y-b)
 const error=r.landmarks.map(p=>dist(project(p.front,r.frontToRear),p.rear))
 assert(Math.abs(Math.sqrt(error.reduce((s,d)=>s+d*d,0)/error.length)-r.rmsPx)<.001)
 const pads=new Map()
 for(const id of Object.keys(parts).filter(id=>parts[id].photoFootprint)){
  const fp=parts[id].photoFootprint
  fp.pads.forEach((xy,i)=>{
   assert(dist(xy,project(fp.rearPixels[i],r.rearToBoard))<.01)
   pads.set(id+'.'+(i+1),xy)
  })
 }
 assert(pads.get('IC3.1')[1]>pads.get('IC3.8')[1])
 assert(parts.IC3.pads[0][1]<parts.IC3.pads[7][1])
 const k=parts.K3.photoFootprint
 assert.equal(k.pads.length+k.extra.length,16)
 assert.equal(k.extra.filter(p=>!p.net).length,5)
 pads.set('K3.AUX',k.extra.find(p=>p.net==='S1').xy)
 pads.set('K3.VIA',r.via.xy)
 let matched=0
 for(const j of jumpers.filter(j=>j.rearPixels)){
  for(const i of [0,1]){
   const px=j.rearPixels[i],point=j.points.at(-i)
   if(!px){assert(j.id==='JP6'&&i===1);continue}
   assert(dist(point,project(px,r.rearToBoard))<.01)
   assert(Math.abs(dist(project(j.pixels.at(-i),r.frontToRear),px)-j.residualPx[i])<.01)
   if(['JP8','JP9'].includes(j.id)){
    const delta=dist(project(j.pixels.at(-i),r.triggerCheck.matrix),px)
    assert(Math.abs(delta-j.localResidualPx[i])<.01&&delta<7)
   }
   matched++
   pads.set(j.id+'.'+(i+1),point.slice(0,2))
  }
 }
 assert.equal(matched,11)
 for(const [i,pin] of [2,4,5,7].entries()){
  const connected=(net,a,b)=>assert(r.routes.some(t=>t.net===net&&t.pins.includes(a)&&t.pins.includes(b)),a+' to '+b)
  connected(parts.IC3.nets[pin-1],'IC3.'+pin,'CT'+i+'.1')
  connected('P'+i,'CT'+i+'.2','RT'+i+'.1')
  connected('P'+i,'RT'+i+'.1','DT'+i+'.1')
 }
 const segments=[],cross=([x,y],[u,v],[a,b])=>(u-x)*(b-y)-(v-y)*(a-x)
 for(const {net,points,pins} of r.routes){
  pins.forEach((pin,i)=>assert.deepStrictEqual(points.at(-i),pads.get(pin),pin))
  for(let i=1;i<points.length;i++){
   const a=points[i-1],b=points[i]
   for(const [n,c,d] of segments)if(n!==net)
    assert(cross(a,b,c)*cross(a,b,d)>=0||cross(c,d,a)*cross(c,d,b)>=0,net+' crosses '+n)
   segments.push([net,a,b])
  }
 }
 console.log('PASS photo registration',r.rmsPx,'px,',matched,'jumper ends,',r.routes.length,'routes')
}
{
 const cad=JSON.parse(read('KDD3786.json'))
 const reports=JSON.parse(read('analysis/trigger-paths.json'))
 const controls={triggerMode:{selectedIndex:0},triggerStats:{},triggerBeats:{},triggerPins:{
  set innerHTML(s){this.text=s;this.children=[]},append(b){this.children.push(b)}
 }}
 const ctx={document:{createElement:()=>({})}}
 vm.runInNewContext(read('analysis/trigger-data.js')+read('realtime/trigger-review.js')+';this.history=triggerRuns',ctx)
 assert.equal(JSON.stringify(ctx.history),JSON.stringify(reports))
 let visited=[]
 ctx.triggerReview(id=>controls[id],cad,(id,net)=>{
  assert(cad.parts[id].nets.includes(net),id+' missing '+net)
  visited.push(id)
 })
 for(let m=0;m<2;m++){
  controls.triggerMode.selectedIndex=m;controls.triggerMode.onchange()
  for(let i=0;i<8;i++){
   visited=[]
   controls.triggerBeats.onclick({target:{dataset:{beat:String(i)}}})
   for(const btn of controls.triggerPins.children)btn.onclick()
   const beat=reports[m].ng.beats[i]
   assert.equal(visited[0],'IC3')
   assert.equal(visited.includes('C53'),!!beat.downEdges)
   for(const j of beat.active)for(const prefix of ['CT','RT','DT'])assert(visited.includes(prefix+j))
   assert.equal(visited.includes('K3'),beat.count===(m?1:2))
   assert(!/NaN|undefined/.test(controls.triggerPins.text))
  }
 }
 console.log('PASS: 16 rhythm inspector steps and pin links')
}
{
 const {parts,foilRoutes,wires,paperJumpers,external,sharedPads,supplyB}=JSON.parse(read('KDD3786.json'))
 assert.deepStrictEqual(parts.R21.pads[0],wires.find(w=>w.net==='VIB').diagramR)
 // Reconstruct the path only from physical endpoints, no implicit net unions.
 for(let detent=0;detent<6;detent++)for(const cut of ['', 'BJ3','BJ6','PLUCK']){
  const graph=new Map()
  function link(a,b){
   if(!graph.has(a))graph.set(a,[])
   if(!graph.has(b))graph.set(b,[])
   graph.get(a).push(b);graph.get(b).push(a)
  }
  for(const r of foilRoutes)link(...r.pins.map(p=>p.startsWith('@')?r.board+p:p))
  for(const j of paperJumpers)if(j.id!==cut)link(...j.pins)
  if(cut!=='PLUCK')link('R@PLUCK','M@PLUCK')
  for(const [a,b,positions] of parts.K4.contacts)if(positions.includes(detent))link('K4.'+(a+1),'K4.'+(b+1))
  function walk(start){
   const seen=new Set([start])
   for(const id of seen)for(const next of graph.get(id)||[])seen.add(next)
   return seen
  }
  const reach=walk('R94.1'),broken=cut==='PLUCK'||cut===(detent<3?'BJ6':'BJ3')
  const input=[]
  for(let r=22;r<=31;r++)if(reach.has('R'+r+'.2')){
   const source=walk('R'+r+'.1')
   const pins=[11,12,13,14].filter(i=>source.has('IC1.'+i))
   assert.equal(pins.length,1)
   input.push([pins[0],parts['R'+r].params.ohm])
  }
  assert.deepStrictEqual(input,broken?[]:detent<3?[[12,3000],[11,8200]]:[[13,15000],[12,15000],[11,6200]],'K4 '+(detent+1)+' cut '+cut)
 }
 console.log('K4 PLUCK paths: 6 detents x 4 continuity states')
 for(const side of ['M','R']){
 const segments=[]
 const ports=new Map(),adj=new Map()
 for(const p of Object.values(parts))if(p.board===side)p.pads.forEach((xy,i)=>ports.set(p.id+'.'+(i+1),{xy,net:p.nets[i]}))
 let min=Infinity
 ports.set('@PLUCK',{xy:wires.find(w=>w.net==='PLUCK')['diagram'+side],net:'PLUCK'})
 if(side==='R')ports.set('@MELODY',{xy:wires.find(w=>w.net==='MELODY').diagramR,net:'MELODY'})
 if(side==='M'){
  const speaker=external.find(e=>e.source==='SP1'&&e.pin===2)
  ports.set('SP1.2@M',{xy:speaker.end,net:speaker.net})
  const left=external.find(e=>e.source==='SP2'&&e.pin===2)
  ports.set('SP2.2@M',{xy:left.end,net:left.net})
  for(const [sp,q] of [['SP1','QR3'],['SP2','QL3']]){
   const supply=external.find(e=>e.source===sp&&e.pin===1)
   assert.deepStrictEqual(ports.get(q+'.1'),{xy:supply.end,net:supply.net})
  }
  for(const [a,b] of sharedPads){
   assert(ports.has(a)&&ports.has(b))
   assert.deepStrictEqual(ports.get(a),ports.get(b))
   adj.set(a,[b]);adj.set(b,[a])
  }
 }
 assert.deepStrictEqual(wires.find(w=>w.net==='MELODY').diagramM,parts.W1.pads[1])
 if(side==='R')for(const j of paperJumpers)j.pins.forEach((pin,i)=>{
  ports.set(pin,{xy:j.points[i].slice(0,2),net:j.net})
  adj.set(pin,[j.pins[1-i]])
 })
 if(side==='M')for(const {net,diagramM} of wires)if(['TEMPO','VIB','G'].includes(net))ports.set('@'+net,{xy:diagramM,net})
 for(const {board,pins,points,net,supplyB:alternate} of foilRoutes){
  if(board!==side)continue
  pins.forEach((pin,i)=>{
   const port=ports.get(pin)
   if(alternate&&supplyB.pins[pin])assert.equal(port.net,'V8')
   assert.deepStrictEqual({...port,net:alternate?supplyB.pins[pin]||port.net:port.net},{xy:points.at(-i),net})
   if(!adj.has(pin))adj.set(pin,[])
   adj.get(pin).push(pins[1-i])
  })
  for(let i=1;i<points.length;i++){
   const [x,y]=points[i-1],dx=points[i][0]-x,dy=points[i][1]-y
   assert(dx||dy)
   for(const s of segments)if(s.net!==net){
    const det=dx*s.dy-dy*s.dx
    if(det){
     const t=((s.x-x)*s.dy-(s.y-y)*s.dx)/det,u=((s.x-x)*dy-(s.y-y)*dx)/det
     assert(t<0||t>1||u<0||u>1,net+' crosses '+s.net)
    }else if((s.x-x)*dy===(s.y-y)*dx){
     const a=((s.x-x)*dx+(s.y-y)*dy)/(dx*dx+dy*dy)
     const b=a+(s.dx*dx+s.dy*dy)/(dx*dx+dy*dy)
     assert(Math.min(a,b)>1||Math.max(a,b)<0,net+' overlaps '+s.net)
    }
   }
   segments.push({x,y,dx,dy,net})
   for(const [id,p] of ports)if((supplyB.pins[id]||p.net)!==net){
    const a=p.xy[0]-x,b=p.xy[1]-y
    const t=Math.max(0,Math.min(1,(a*dx+b*dy)/(dx*dx+dy*dy)))
    const d=Math.hypot(a-t*dx,b-t*dy)
    assert(d>11,net+' near '+id+' at '+d)
    min=Math.min(min,d)
   }
  }
 }
 if(side==='M'){
  assert(adj.get('QR3.1').includes('QL3.1'))
  assert.deepStrictEqual(supplyB.pins,{'Q91.1':'V9','R95.1':'V9'})
  for(const path of [['QL3.1','R95.1','Q91.1','IC2.14'],['IC2.7','@G','R20.2','C91.2','R93.2','Q92.3']])
   for(let i=1;i<path.length;i++)assert(adj.get(path[i-1]).includes(path[i]),path[i])
  assert(adj.get('C103.2').includes('C104.1'))
  assert(adj.get('C103.2').includes('W2.2'))
 }
 if(side==='R'){
  for(const [j,pin] of [2,4,5,7].entries()){
   const ct='CT'+j,rt='RT'+j,dt='DT'+j
   assert(adj.get('IC3.'+pin).includes(ct+'.1'))
   assert(adj.get(ct+'.2').includes(rt+'.1'))
   assert(adj.get(dt+'.1').some(k=>k===ct+'.2'||k===rt+'.1'))
   const seen=new Set([dt+'.2'])
   for(const id of seen)for(const next of adj.get(id)||[])seen.add(next)
   for(const pad of ['K2.1','R55.1','R56.1'])assert(seen.has(pad),dt+' -> '+pad)
  }
  for(const [id,pin] of [['BS1',2],['BS2',4],['BSG',13]]){
   const seen=new Set([id+'.1'])
   for(const p of seen)for(const next of adj.get(p)||[])seen.add(next)
   assert(seen.has('IC3.'+pin))
  }
  for(const n of ['P0','P1','P2','P3','CLK3','RESET','S0','S3','S4','S6','S8','TRIG','DOWN','BEATP']){
   const pins=[...ports.keys()].filter(k=>ports.get(k).net===n)
   const seen=new Set([pins[0]])
   for(const pin of seen)for(const next of adj.get(pin)||[])seen.add(next)
   assert.deepStrictEqual(seen,new Set(pins),n)
  }
  // Both poles, including the two B-sheet jumpers.
  const groups=[
   ['IC1.11','R30.1','R31.1','R29.1'],['IC1.12','R28.1','R26.1','R27.1'],
   ['IC1.13','R25.1','R24.1','R23.1'],['IC1.14','R22.1'],
   ['K4.3','R27.2','R25.2','R29.2'],['K4.4','K4.6','R28.2','R30.2']
  ]
  for(const group of groups){
   const seen=new Set([group[0]])
   for(const pin of seen)for(const next of adj.get(pin)||[])seen.add(next)
   for(const pin of group)assert(seen.has(pin),'missing K4 route '+pin)
  }
  assert(parts.R26.pads[0][0]<parts.R27.pads[0][0])
 }
 for(const net of side==='R'?['VCLK','FB','T1','T2','T3','T5','T6','PLUCK','PICK','BRIGHT','LP','MELODY','F4','F8']:['MA','MW','LV','LINPUT','LIN','LE','LLO','LB','LHI','LOUT','LSP','RINPUT','RIN','ROUT','RE','RLO','RB','RHI','RSP','PLUCK','TEMPO','VIB','VIBAC','MB','ME','MP','MG','MO','TP0','TP1','TP2','TP3','TP4','VO1','VO2','VO3','VO4','VO5']){
  const ids=[...ports.keys()].filter(k=>ports.get(k).net===net&&k!=='W3.3')
  const seen=new Set([ids[0]])
  for(const id of seen)for(const p of adj.get(id)||[])seen.add(p)
  assert.deepStrictEqual(seen,new Set(ids),net)
 }
 assert(!adj.has('W3.3'))
 assert.deepStrictEqual(parts.W3.unverifiedPads,[3])
 console.log(side,'Foil links',foilRoutes.filter(r=>r.board===side).length,'nearest other pad centre (px)',min)
 }
}
const scripts=[...read('index.html').matchAll(/<script src="(.+?)"/g)].map(m=>m[1])
new vm.Script(scripts.map(read).join('\n;'))
const T=require('./three.js')
const test=read('circuit.js')+';'+read('copper.js')+';'+read('engine.js')+';'+read('assembly3d.js')+';'+read('bench.js').replace('workbench()\n','workbench()\n')
const model=new Function('THREE','ResizeObserver','val','idx','powered',test.slice(0,test.indexOf('function workbench'))+
'\nconst parts=Object.values(CAD.parts), wires=CAD.wires, by=CAD.parts;'+test.slice(test.indexOf('const positions='),test.indexOf(' let view='))+
test.slice(test.indexOf(' function shape('),test.indexOf(' function board(s)'))+
'return {circuit,parts,by,wires,copper,positions,sizes,pos,shape,assembly3D}')
global.devicePixelRatio=1
let meshCount=0,drawn=new Set()
let paper=false
const three={...T,WebGLRenderer:class {
 domElement={};setPixelRatio(){} setSize(){} dispose(){}
 render(scene,camera){
 scene.updateMatrixWorld();camera.updateMatrixWorld()
 if(checkWipers){
  const sliders=scene.children.flatMap(o=>o.userData.items||[]).filter(item=>
   ['K2','K3'].includes(item.id)&&item.matrix.elements[13]===-15)
  assert.equal(sliders.length,4)
  for(const id of ['K2','K3']){
   const part=data.by[id],detent=id==='K2'?mode:style
   for(const [i,j,on] of part.contacts)if(on.includes(detent)){
    const [x,z]=data.pos('R',part.pads[i]),[u,v]=data.pos('R',part.pads[j])
    const a=id==='K2'?(x+u)/2:data.positions.R[0]+part.detents[style]
    const wiper=sliders.find(item=>item.id===id&&Math.abs(item.matrix.elements[14]-(z+v)/2)<=1)
    assert(wiper&&wiper.matrix.elements[12]===a,id+' wiper '+detent)
    for(const pin of [i,j]){
     const [px,pz]=data.pos('R',part.pads[pin]),e=wiper.matrix.elements
     assert(Math.abs(e[12]-px)<=(e[0]+part.lands[pin][0])/2)
     assert(Math.abs(e[14]-pz)<=(e[10]+part.lands[pin][1])/2)
    }
   }
  }
 }
 const front=scene.children.filter(o=>o.userData.front)
 const links=require('./KDD3786.json')[paper?'paperJumpers':'jumpers']
 assert.equal(front.length,links.length)
 for(const link of links){
  const curve=front.find(o=>o.name===link.id).geometry.parameters.path
  for(const i of [0,1]){
   const [x,z,h]=link.points.at(-i)
   const [u,v]=data.pos('R',[x,z])
   assert(curve.getPoint(i).distanceTo(new T.Vector3(u,h,v))<1e-5)
  }
 }
 for(const wire of wires){
  const tube=scene.children.find(o=>o.userData.net===wire.net&&o.geometry.parameters.path.isCubicBezierCurve3)
  assert(tube,wire.net)
  for(const [i,side] of ['M','R'].entries()){
   const end=tube.geometry.parameters.path.getPoint(i)
   assert.deepStrictEqual([end.x,end.z],data.pos(side,wire[paper?'diagram'+side:side]))
  }
 }
 for(let obj of scene.children){
 if(!obj.isMesh)continue
 meshCount++
 const p=obj.geometry.attributes.position
 if(obj.userData.front)for(let j=0;j<p.count;j++)assert(p.getY(j)>0)
 if(obj.userData.net){
  for(let j=0;j<p.count;j++)assert(p.getY(j)<-11,'Wire crosses solder face: '+obj.userData.net)
 }
 for(let v of p.array)assert(Number.isFinite(v))
 if(obj.userData.items)for(let item of obj.userData.items){assert(item.matrix.elements.every(Number.isFinite));drawn.add(item.id)}
 }
 }
}}
let mode=0,style=0,checkWipers=false
let data=model(three,class{observe(){} disconnect(){}},()=>50,id=>id==='mode'?mode:id==='styleSel'?style:0,true)
let {parts,by,wires,circuit:c}=data
const network=new Function(read('symbols.js')+';return netSheet')()
for(let p of parts){
 assert(p.at?.every(Number.isFinite))
 let sheet=network(parts,p,p.nets[0],true)
 assert(sheet.focus.every(Number.isFinite)&&sheet.svg.includes('#09151f')&&!sheet.svg.includes('NaN'))
 let page=network(parts,p,p.nets[0])
 assert(page.focus.every(Number.isFinite)&&!page.svg.includes('NaN'))
}
assert(!scripts.includes('drawing.js'))
for(let p of parts){
 assert.equal(p.pads.length,p.nets.length)
 assert(p.at||/^(RK|SK)/.test(p.id))
 assert(p.pads.every(([a,b])=>a>=0&&b>=0&&a<=data.sizes[p.board][0]&&b<=data.sizes[p.board][1]),p.id)
}
let scene=data.assembly3D({clientWidth:1024,clientHeight:768,append(){}},data)
scene.select(by.IC1,'F1',false);scene.focus(by.R23);scene.flip();scene.dispose()
assert.equal(drawn.size,parts.length)
paper=true
const drawing=data.assembly3D({clientWidth:1024,clientHeight:768,append(){}},{...data,paper})
checkWipers=true
for(mode=0;mode<2;mode++)for(style=0;style<6;style++)drawing.select(by.K3,'RESET',true)
checkWipers=false
mode=style=0
drawing.select(by.IC1,'VCLK',false);drawing.focus(by.IC1);drawing.flip();drawing.dispose()
paper=false
console.log(parts.length,drawn.size,meshCount,'3D object transforms tested')
for(const omitted of [['CR2'],['CR2','CL2']]){
 drawn.clear()
 const alternate=data.assembly3D({clientWidth:1024,clientHeight:768,append(){}},{...data,omitted})
 alternate.select(by.CR2,'ROUT',false);alternate.flip();alternate.dispose()
 assert(drawn.has('CR2'),'empty through-hole pair must be retained')
 assert.equal(drawn.has('CL2'),!omitted.includes('CL2'))
 assert(drawn.has('RL1'))
}
assert.deepEqual(by.CL2.pads,by.RL1.pads)
for(const side of ['L','R']){
 const ids=['C1','C3','R1','R2','R3','R4','Q1','Q2','Q3','Q4','D1'].map(k=>k[0]+side+k[1])
 const pads=ids.flatMap(k=>by[k].pads.map(p=>p.join(',')))
 assert.equal(new Set(pads).size,pads.length)
}
let set=s=>new Set(parts.filter(p=>p.board===s).flatMap(p=>p.nets))
assert.deepEqual(new Set([...set('R')].filter(n=>set('M').has(n))),new Set(wires.map(w=>w.net)))
let v=new Set()
for(let n=0;n<37;n++){
 assert(Math.abs(c.pitch(n)-440*2**((n-21)/12))<1e-7)
 for(let j=0;j<6;j++){
 let d=c.solve(n,48000,2048,j,-23)
 assert(d.every(Number.isFinite)&&Math.max(...d)>.025&&Math.min(...d)<-.025)
 if(!n)v.add(d.join(','))
 }
}
assert.equal(v.size,6)
const beats=new Set()
for(let i=0;i<6;i++){
 let t=c.timing(i,0,false),s=Array.from({length:t.limit},(_,q)=>{let a=c.timing(i,q,false);return a.drum?'D':a.cym?'C':'-'}).join('')
 beats.add(s);console.log(i,t.limit,s)
}
assert.equal(beats.size,6)
c.open.add('MELODY');assert(c.solve(21,48000,128,0,0).every(a=>!a))
console.log('PASS: syntax, shared nets, pin counts, keyboard, 222 waveforms, wire cut')
