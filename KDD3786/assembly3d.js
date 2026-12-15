function assembly3D(root,{parts,positions,sizes,pos,shape,wires,choose,selectNet,omitted=[],paper=false}){
 const T=THREE,R=new T.WebGLRenderer({alpha:true,antialias:true}),S=new T.Scene(),C=new T.OrthographicCamera(-1,1,1,-1,1,10000)
 const dom=R.domElement;root.append(dom);R.setPixelRatio(Math.min(2,devicePixelRatio))
 const V=(x,y,z)=>new T.Vector3(x,y,z),up=V(0,1,0),ray=new T.Raycaster()
 let yaw=.05,el=1.02,panX=2395,panZ=815,mag=1,grab=null,selected,signal,hide=false
 const keyLight=new T.DirectionalLight(0xfff6e8,2.25);keyLight.position.set(600,1200,-340)
 S.add(keyLight,new T.HemisphereLight(0xe6f2ff,0xecdcbf,1.65))
 const unit={box:new T.BoxGeometry(),barrel:new T.CylinderGeometry(.5,.5,1,16),ball:new T.SphereGeometry(.5,10,8)}
 const dummy=new T.Object3D(),batches={},pickable=[],geometries=new Set(),materials=new Set()
 function instance(type,xyz,size,color,id,n,rot=[0,0,0],layer='body'){
  const k=type+layer
  if(!batches[k])batches[k]={layer,geometry:unit[type],items:[]}
  dummy.position.set(...xyz);dummy.scale.set(...size)
  if(rot.isQuaternion)dummy.quaternion.copy(rot);else dummy.rotation.set(...rot)
  dummy.updateMatrix()
  batches[k].items.push({matrix:dummy.matrix.clone(),color,id,n})
 }
 function rod(a,b,r,col,id,n,layer){
 let d=b.clone().sub(a),mid=a.clone().lerp(b,.5)
 instance('barrel',mid.toArray(),[r,d.length(),r],col,id,n,new T.Quaternion().setFromUnitVectors(up,d.normalize()),layer)
 }
 function mesh(geo,col,metalness=.14){
 let m=new T.MeshStandardMaterial({color:col,metalness,roughness:.54,side:T.DoubleSide}),o=new T.Mesh(geo,m)
 geometries.add(geo);materials.add(m);S.add(o);return o
 }
 function board(side){
 let [w,h]=sizes[side],[x,z]=positions[side]
 let pts=side==='R'?[[0,0],[180,0],[180,31],[212,31],[212,0],[664,0],[664,57],[716,57],[716,0],[2172,0],[2172,217],[w,217],[w,h],[0,h]]:side==='M'?[[0,115],[90,48],[w,48],[w,h],[1783,h],[1783,h-44],[1720,h-44],[1720,h],[1000,h],[1000,h-23],[975,h-23],[975,h],[80,h],[80,458],[0,458]]:[[0,0],[w,0],[w,h],[0,h]]
 let outline=new T.Shape(pts.map(([a,b])=>new T.Vector2(a,b)))
 let obj=mesh(new T.ExtrudeGeometry(outline,{depth:11,bevelEnabled:false}),side==='X'?0x33393c:0xa6743d)
 obj.rotation.x=Math.PI/2;obj.position.set(x,0,z)
 if(side==='X')return
 let trace=new T.ShapePath()
 for(let r of copper[side]){
 trace.moveTo(...r[0]);for(let p of r.slice(1))trace.lineTo(...p);trace.lineTo(...r[0])
 }
 let mask=mesh(new T.ShapeGeometry(outline),0x153e28);mask.rotation.x=Math.PI/2;mask.position.set(x,-11.3,z)
 let foil=mesh(new T.ShapeGeometry(trace.toShapes(true)),0x478355,.22);foil.rotation.x=Math.PI/2;foil.position.set(x,-11.7,z)
 }
 Object.keys(sizes).forEach(board)
 if(!paper){
  const [tx,ty,ex,ey]=CAD.tonePhoto.mask
  const tone=mesh(new T.BoxGeometry(ex-tx,.08,ey-ty),0x153e28)
  tone.userData.photoMask='R'
  const [mx,mz]=pos('R',[(tx+ex)/2,(ty+ey)/2])
  tone.position.set(mx,-11.81,mz)
  const [l,t,r,bottom]=CAD.gatePhoto.mask
  const gate=mesh(new T.BoxGeometry(r-l,.08,bottom-t),0x153e28)
  gate.userData.photoMask='M'
  const [gx,gz]=pos('M',[(l+r)/2,(t+bottom)/2])
  gate.position.set(gx,-11.81,gz)
  const {mask:[a,b,c,d],via}=CAD.rhythmPhoto
  const [x,z]=pos('R',[(a+c)/2,(b+d)/2]),[u,v]=pos('R',via.xy)
  const patch=mesh(new T.BoxGeometry(c-a,.08,d-b),0x153e28)
  patch.userData.photoMask='R'
  patch.position.set(x,-11.81,z)
  instance('ball',[u,-14,v],[13,8,13],0xb9c4cd,'K3',null,undefined,'pad')
 }
 for(const wire of wires)if(['TEMPO','VIB','G'].includes(wire.net)){
  const [x,z]=pos('M',wire.diagramM)
  instance('barrel',[x,-12.4,z],[23,1.6,23],0xc28e50,'IC2',wire.net,undefined,'pad')
  instance('barrel',[x,-13.4,z],[7,1,7],0x161a1d,'IC2',wire.net,undefined,'pad')
 }
 for(const route of [...CAD.foilRoutes.filter(r=>paper||r.board!=='R'&&!r.supplyB&&!r.pins.some(k=>CAD.parts[k.split('.')[0]]?.gateMount)),...(paper?[]:[...CAD.tonePhoto.routes,...CAD.rhythmPhoto.routes,...CAD.gatePhoto.routes])]){
  const pts=route.points.map(pt=>pos(route.board,pt))
  for(let i=1;i<pts.length;i++){
   const [x,z]=pts[i-1],[u,v]=pts[i]
   instance('box',[(x+u)/2,-12,(z+v)/2],[Math.hypot(u-x,v-z)+1,.45,6],
    route.supplyB?0xe690cc:0xb48649,route.pins[0]==='@G'?'IC2':/^(BS|JP)/.test(route.pins[0])?'IC3':route.pins[0].split('.')[0],route.net,[0,-Math.atan2(v-z,u-x),0],'pad')
  }
 }
 const silver=0xb9c4cd,black=0x22232a,body=0x222528
 for(let original of parts){
 let p=original
 if(!paper&&p.toneMount)p={...p,...p.toneMount};if(!paper&&p.gateMount)p={...p,...p.gateMount}
 if(!paper&&p.rearMount)p={...p,...p.rearMount,backBody:true}
 if(!paper&&p.photoReference)p={...p,origin:p.photoReference,referenceOnly:true,pads:[]}
 if(!paper&&p.photoFootprint)p={...p,...p.photoFootprint,photo:true}
 if(!paper&&p.photoOffset){
 const [dx,dy]=p.photoOffset
 p={...p,pads:p.pads.map(([x,y])=>[x+dx,y+dy])}
 }
 let {x,y:z,w,h,t,col,ang}=shape(p),id=p.id
 const empty=omitted.includes(id)
 if(empty&&id==='CL2')continue
 ;[x,z]=pos(p.board,[x,z])
 let box=(u,a,v,l,b,d,c,angle=0)=>instance('box',[x+u,a,z+v],[l,b,d],c,id,null,[0,-angle,0])
 let cyl=(u,a,v,r,b,c)=>instance('barrel',[x+u,a,z+v],[r,b,r],c,id)
 if(p.photo&&p.extra)for(const {xy,net} of p.extra){
  const [u,v]=pos(p.board,xy)
  instance('barrel',[u,-12.4,v],[18,2,18],0xd59a45,id,net,undefined,'pad')
  instance(net?'ball':'barrel',[u,-14,v],[11,net?8:2,11],net?silver:black,id,net,undefined,'pad')
 }
 p.pads.forEach((pt,i)=>{
 let [u,v]=pos(p.board,pt),n=(paper&&CAD.supplyB.pins[p.id+'.'+(i+1)])||p.nets[i]
 if(p.backBody){
  instance('ball',[u,-14,v],[11,8,11],silver,id,n,undefined,'pad')
  rod(V(u,-14,v),V(u,-p.depth,z),2.5,silver,id,n)
  rod(V(u,-p.depth,z),V(x,-p.depth,z),2.5,silver,id,n)
  return
 }
 if(p.terminalLands){
  const [w,h]=p.terminalLands[i],unknown=p.unverifiedPads.includes(i+1)
  instance('box',[u,-12.4,v],[w,2,h],unknown?0x917558:0xd59a45,id,unknown?null:n,undefined,'pad')
  instance('box',[u,-13.6,v],[w*.48,1,h*.26],black,id,unknown?null:n,undefined,'pad')
  return
 }
 if(id==='CL2'){
  rod(V(u,15,v),V(x,21,z),3,silver,id,n)
  return
 }
 if(empty){
  for(const a of [-12.4,1]){
   instance('barrel',[u,a,v],[16,2,16],0xd59a45,id,n,undefined,'pad')
   instance('barrel',[u,a,v],[7,3,7],black,id,null,undefined,'pad')
  }
  return
 }
 if(p.lands){
  const [width,depth]=p.lands[i]
  instance('box',[u,-12.4,v],[width,2,depth],0xd59a45,id,n,undefined,'pad')
  if(p.photo)instance('ball',[u,-14,v],[14,9,14],silver,id,n,undefined,'pad')
  return
 }
 instance('barrel',[u,-12.4,v],[16,2,16],0xd59a45,id,n,undefined,'pad')
 instance('ball',[u,-14,v],[12,9,12],silver,id,n,undefined,'pad')
 instance('barrel',[u,1,v],[4,32,4],silver,id,n)
 if((t==='R'||t==='D')&&p.pads.length===2)rod(V(u,15,v),V(x,15,z),3,silver,id,n)
 else if(t==='Q'||t==='C'||id.startsWith('IC'))rod(V(u,12,v),V(x,21,z),3,silver,id,n)
 })
 if(empty)continue
 if(id.startsWith('IC')){
 box(0,23,0,w-9,19,h-9,black);cyl((p.pads[0][0]-shape(p).x)*.76,33,(p.pads[0][1]-shape(p).y)*.82,9,2,0xc3c8c5)
 }else if(t==='R'||t==='D'){
 let axis=V(Math.cos(ang),0,Math.sin(ang)),c=V(x,p.backBody?-p.depth:15,z),at=a=>c.clone().addScaledVector(axis,w*a)
 rod(at(-.5),at(.5),t==='R'?17:14,t==='R'?0xe5c695:0x302626,id)
 if(t==='R'){
 const bands=[0x161719,0x6e381b,0xcc3622,0xff8926,0xf3db35,0x2b9350,0x2651a4,0x6c379b,0x77797b,0xeeeeef]
 let v=circuit.value(id)
 if(Number.isFinite(v)){
 let e=Math.floor(Math.log10(v))-1,ds=Math.round(v/10**e)
 ;[bands[Math.floor(ds/10)],bands[ds%10],bands[e]||silver,0xd4aa50].forEach((a,i)=>rod(at(-.36+i*.214),at(-.29+i*.214),17.6,a,id))
 }
 }else rod(at(.24),at(.36),14.7,silver,id)
 }else if(t==='Q'){
 cyl(0,31,0,32,33,black);box(0,32,10,27,32,10,body)
 }else if(t==='C'){
 if(p.value.endsWith('u')){cyl(0,34,0,30,53,col);cyl(0,61,0,26,2,silver);box(0,62,0,17,1,2,black);box(14,34,0,3,46,5,0xbcd2e1)}
 else box(0,26,0,w,27,15,col,ang)
 }else if(t==='W'||t==='K'){
 if(id==='W5'){cyl(0,15,0,43,24,0x27776b);box(0,28,0,31,3,5,black);continue}
 let vertical=t==='W',u=vertical?0:1
 const gap=paper&&id==='K4'?12:0
 box(0,19+gap/2,0,w,31-gap,h,0x8d9191);box(0,36,0,w-4,5,h-4,0xc5c4b6)
 box(0,40,0,u?w-30:15,4,u?19:h-30,black)
 let offsets={W1:val('main')/100,W2:val('acc')/100,W3:(val('tempo')-50)/150,W4:val('mand')/100,K4:idx('tone')/5,K3:idx('styleSel')/5,K2:idx('mode'),K1:+powered}
 let amt=offsets[id]-.5
 if(id==='K2'){
  const detent=idx('mode')
  instance('box',[pos('R',p.pads[1+detent])[0],60,z],[23,41,21],black,id,null,undefined,'knob')
  for(const [i,j,modes] of p.contacts)if(modes.includes(detent)){
   const [a,b]=pos('R',p.pads[i]),c=pos('R',p.pads[j])[0]
   instance('box',[(a+c)/2,-15,b],[Math.abs(c-a)+8,3,10],silver,id,null,undefined,'wiper')
  }
 }else if(id==='K3'){
  const sx=pos('R',[p.detents[idx('styleSel')],0])[0]
  instance('box',[sx,60,z],[23,41,21],black,id,null,undefined,'knob')
  if(p.photo){
   for(const i of [6,7])instance('box',[sx,5,pos('R',p.pads[i])[1]],[16,6,13],silver,id,null,undefined,'wiper')
  }else for(const [i,j] of [[6,0],[7,9]]){
   const a=pos('R',p.pads[i])[1],b=pos('R',p.pads[j])[1]
   instance('box',[sx,-15,(a+b)/2],[10,3,Math.abs(a-b)+8],silver,id,null,undefined,'wiper')
  }
 }else if(p.lands){
  const sliderX=pos(p.board,p.pads[idx('tone')])[0]
  instance('box',[sliderX,60,z],[23,41,21],black,id,null,undefined,'knob')
  for(const [i,j] of [[0,6],[10,8]]){
   const start=pos(p.board,p.pads[i])[1],end=pos(p.board,p.pads[j])[1]
   instance('box',[sliderX,-15,(start+end)/2],[10,3,Math.abs(start-end)+8],silver,id,null,undefined,'wiper')
  }
 }else box(u?amt*(w-55):0,60,u?0:amt*(h-55),23,41,21,black)
 }else if(id.startsWith('LED')){cyl(0,28,0,23,30,col);instance('ball',[x,43,z],[23,24,23],col,id)}
 else if(id.startsWith('SP')){cyl(0,21,0,188,39,silver);cyl(0,42,0,171,11,black);cyl(0,49,0,75,22,0x3f4143)}
 else if(id.startsWith('SK'))box(0,15,0,29,15,56,0xe8dfc6)
 else box(0,26,0,w,44,h,col)
 }
 for(let b of Object.values(batches)){
 let mat=new T.MeshStandardMaterial({metalness:.24,roughness:.53})
 let m=b.mesh=new T.InstancedMesh(b.geometry,mat,b.items.length)
 b.items.forEach((a,i)=>m.setMatrixAt(i,a.matrix))
 m.userData.items=b.items;S.add(m);pickable.push(m);geometries.add(b.geometry);materials.add(mat)
 }
 const jumpers=(paper?CAD.paperJumpers:CAD.jumpers).map(j=>{
 const knots=j.points.map(([x,z,h])=>V(x+positions.R[0],h,z+positions.R[1]))
 const curve=paper?new T.LineCurve3(...knots):new T.CatmullRomCurve3(knots)
 const o=mesh(new T.TubeGeometry(curve,52,j.bare?1.9:4.3,10,false),j.color,j.bare?.72:.08)
 o.name=j.id;o.userData.front=true;o.userData.chip=paper?(j.id.startsWith('BS')?'IC3':'K4'):j.ref.includes("右侧")?"IC1":"IC3";o.userData.signal=j.net;pickable.push(o)
 for(const [x,z,height] of [j.points[0],j.points.at(-1)]){
 if(j.rearPixels&&j.rearPixels[1]===null&&x===j.points.at(-1)[0])continue
 const u=x+positions.R[0],w=z+positions.R[1]
 const pin=mesh(new T.CylinderGeometry(2,2,height+13,10),0xb2babe,.8)
 pin.position.set(u,(height-13)/2,w);pin.userData.joint=true
 const joint=mesh(new T.SphereGeometry(5.8,12,9),0xbec6c9,.75)
 joint.position.set(u,-13,w);joint.scale.y=.72;joint.userData.joint=true
 }
 return o
 })
 const harness=wires.concat(CAD.external.map(a=>!paper&&a.photoEnd?{...a,end:a.photoEnd,color:a.photoColor}:a))
 const leads=harness.map((w,i)=>{
 if(w.X){
 let [a,b]=pos(w.board,w.end),[u,v]=pos('X',w.X)
 let line=new T.CatmullRomCurve3([V(a,-15,b),V(a,-82,b+22),V((a+u)/2,-128-4*i,(b+v)/2),V(u,-82,v-40),V(u,-15,v)])
 let o=mesh(new T.TubeGeometry(line,44,3.4,8,false),w.color);o.userData.net=w.net;pickable.push(o);return o
 }
 let [a,b]=pos('M',paper?w.diagramM:w.M),[u,v]=pos('R',paper?w.diagramR:w.R)
 let curve=new T.CubicBezierCurve3(V(a,-17,b),V(a,-105-i*9,w.bend),V(u,-105-i*9,w.bend),V(u,-17,v))
 for(let [x,z] of [[a,b],[u,v]]){let joint=mesh(new T.SphereGeometry(10,12,8),silver);joint.position.set(x,-14,z);joint.userData.joint=true}
 let o=mesh(new T.TubeGeometry(curve,52,5,8,false),w.color);o.userData.net=w.net;pickable.push(o);return o
 })
 function render(){
 let w=root.clientWidth,h=root.clientHeight;if(!w||!h)return
 jumpers.forEach(o=>o.visible=(!hide||paper)&&el>=0&&(!paper||!circuit.open.has(o.name)))
 leads.forEach((o,i)=>{o.visible=!hide&&el<0&&(!circuit.open.has(o.userData.net)||i>=wires.length)})
 let u=Math.max(5020/w,2040/h)/mag
 C.left=-w*u/2;C.right=-C.left;C.top=h*u/2;C.bottom=-C.top;C.updateProjectionMatrix()
 C.position.set(panX+Math.sin(yaw)*Math.cos(el)*4300,Math.sin(el)*4300,panZ+Math.cos(yaw)*Math.cos(el)*4300)
 C.lookAt(panX,0,panZ);R.setSize(w,h,false);R.render(S,C)
 }
 function select(p,n,hidden){
 selected=p;signal=n;hide=hidden
 jumpers.forEach(o=>o.material.emissive.set(o.userData.signal===n?0x197777:p.id===o.userData.chip?0x18442d:0))
 for(let b of Object.values(batches)){
 let m=b.mesh;m.visible=!hide||b.layer==='pad'||b.layer==='wiper'
 if(b.layer==='knob'||b.layer==='wiper'){
  const a=pos('R',CAD.parts.K4.pads[idx('tone')])[0]
  b.items.forEach((item,j)=>{
   let x=a
   if(item.id==='K3')x=pos('R',[(paper?CAD.parts.K3:CAD.parts.K3.photoFootprint).detents[idx('styleSel')],0])[0]
   if(item.id==='K2'){
    const k=CAD.parts.K2,contacts=k.contacts.filter(c=>c[2].includes(idx('mode')))
    const [left,right]=contacts.find(([i])=>pos('R',k.pads[i])[1]===item.matrix.elements[14])||contacts[0]
    x=pos('R',k.pads[right])[0]
    if(b.layer==='wiper'){
     const base=pos('R',k.pads[left])[0]
     item.matrix.elements[0]=Math.abs(x-base)+8
     x=(x+base)/2
    }
   }
   item.matrix.elements[12]=x;m.setMatrixAt(j,item.matrix)
  })
  m.instanceMatrix.needsUpdate=true;m.boundingSphere=null
 }
 b.items.forEach((o,i)=>m.setColorAt(i,new T.Color(o.n===signal?0x42fbff:o.id===p.id?0xff9424:o.color)))
 m.instanceColor.needsUpdate=true
 }
 leads.forEach((o,i)=>{o.material.color.set(harness[i].color);o.material.emissive.set(o.userData.net===signal?0x9e6613:0);o.visible=!hide&&(!circuit.open.has(o.userData.net)||i>=wires.length)})
 render()
 }
 dom.oncontextmenu=e=>e.preventDefault()
 dom.onwheel=e=>{e.preventDefault();mag=Math.min(20,Math.max(.45,mag*Math.exp(-e.deltaY*.0014)));render()}
 dom.onpointerdown=e=>{dom.setPointerCapture(e.pointerId);grab=[e.clientX,e.clientY,yaw,el,panX,panZ,e.button||e.shiftKey]}
 dom.onpointermove=e=>{
 if(!grab)return
 let [x,y,a,b,c,d,pan]=grab,dx=e.clientX-x,dy=e.clientY-y
 if(pan){let f=2*C.right/dom.clientWidth;panX=c-f*(dx*Math.cos(a)+dy*Math.sin(a));panZ=d-f*(dy*Math.cos(a)-dx*Math.sin(a))}
 else {yaw=a-dx*.008;el=Math.min(1.565,Math.max(-1.565,b+dy*.009))}
 render()
 }
 dom.onpointerup=e=>{
 if(!grab)return
 let [x,y]=grab;grab=null
 if(Math.hypot(e.clientX-x,e.clientY-y)>5)return
 let r=dom.getBoundingClientRect()
 ray.setFromCamera({x:2*(x-r.left)/r.width-1,y:1-2*(y-r.top)/r.height},C)
 let hit=ray.intersectObjects(pickable.filter(o=>o.visible),false)[0]
 if(!hit)return
 let a=hit.object.userData
 if(a.front)choose(a.chip,a.signal);else if(a.net)selectNet(a.net)
 else {let item=a.items[hit.instanceId];choose(item.id,item.n)}
 }
 dom.onpointercancel=()=>grab=null
 let obs=new ResizeObserver(render);obs.observe(root)
 return {select,reset(){panX=2395;panZ=815;yaw=.05;el=1.02;mag=1;render()},
 focus(p){if(!paper&&p.toneMount)p={...p,...p.toneMount};if(!paper&&p.gateMount)p={...p,...p.gateMount};let {x,y}=shape(!paper&&p.photoFootprint?{...p,...p.photoFootprint}:p);if(!paper&&p.rearMount)[x,y]=p.rearMount.origin;if(!paper&&p.photoReference)[x,y]=p.photoReference;if(!paper&&p.photoOffset){x+=p.photoOffset[0];y+=p.photoOffset[1]}[panX,panZ]=pos(p.board,[x,y]);mag=p.id.startsWith('K')?4:7;render()},
 flip(){el=-el;yaw+=Math.PI;render()},
 dispose(){obs.disconnect();for(let b of Object.values(batches))b.mesh.dispose();geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());R.dispose()}}
}
