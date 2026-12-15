// Orthographic assembly viewer. Geometry and component linking are model-owned.
function assemblyViewer(host,build,pick){
 const scene=new THREE.Scene(),root=new THREE.Group(),camera=new THREE.OrthographicCamera(-7,7,5,-5,.1,100)
 const renderer=new THREE.WebGLRenderer({antialias:true,alpha:true})
 renderer.setPixelRatio(Math.min(2,devicePixelRatio))
 host.appendChild(renderer.domElement)
 scene.add(root,new THREE.HemisphereLight(0xffffff,0x75879b,2.1))
 const sun=new THREE.DirectionalLight(0xfff3dd,2.2)
 sun.position.set(-4,10,6);scene.add(sun)
 const layers=[],targets=[]
 function layer(offset){
   const g=new THREE.Group()
   g.userData.offset=offset;layers.push(g);root.add(g);return g
 }
 function part(parent,kind,color,xyz,size,info){
   const geo=kind==='box'?new THREE.BoxGeometry(...size):new THREE.CylinderGeometry(size[0],size[0],size[1],32)
   const obj=new THREE.Mesh(geo,new THREE.MeshStandardMaterial({color,roughness:.55}))
   obj.position.set(...xyz);parent.add(obj)
   if(info){obj.userData.info=info;targets.push(obj)}
   return obj
 }
 const animate=build({layer,part,root})
 let yaw=-.26,pitch=.92,zoom=1,explode=.45,drag=null,chosen
 const ray=new THREE.Raycaster(),point=new THREE.Vector2()
 function draw(){
   const w=host.clientWidth,h=host.clientHeight
   if(!w||!h)return
   const height=Math.max(9.6+explode*8,15*h/w)/zoom
   root.position.z=explode*.65
   camera.left=-(camera.right=height*w/h/2);camera.bottom=-(camera.top=height/2)
   camera.position.set(20*Math.cos(pitch)*Math.sin(yaw),20*Math.sin(pitch),20*Math.cos(pitch)*Math.cos(yaw))
   camera.lookAt(0,0,0);camera.updateProjectionMatrix()
   for(const g of layers)g.position.y=g.userData.offset*explode
   if(animate)animate()
   renderer.render(scene,camera)
 }
 const canvas=renderer.domElement
 canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);drag=[e.clientX,e.clientY,yaw,pitch]}
 canvas.onpointermove=e=>{
   if(!drag)return
   yaw=drag[2]-(e.clientX-drag[0])*.008
   pitch=Math.max(-1.5,Math.min(1.54,drag[3]+(e.clientY-drag[1])*.008));draw()
 }
 canvas.onpointerup=e=>{
   if(!drag)return
   const click=Math.hypot(e.clientX-drag[0],e.clientY-drag[1])<6
   drag=null;if(!click)return
   const r=canvas.getBoundingClientRect()
   point.set(2*(e.clientX-r.left)/r.width-1,1-2*(e.clientY-r.top)/r.height)
   ray.setFromCamera(point,camera)
   const hit=ray.intersectObjects(targets,false)[0]?.object
   if(chosen)chosen.material.emissive.setHex(0)
   chosen=hit
   if(hit){hit.material.emissive.setHex(0x995520);pick(hit.userData.info)}
   draw()
 }
 canvas.onpointercancel=()=>drag=null
 canvas.onwheel=e=>{e.preventDefault();zoom=Math.min(4,Math.max(.5,zoom*Math.exp(-e.deltaY*.001)));draw()}
 const resize=new ResizeObserver(()=>{renderer.setSize(host.clientWidth,host.clientHeight,false);draw()})
 resize.observe(host)
 function project(label){
   const target=targets.find(o=>o.userData.info.label===label)
   if(!target)return null
   const p=target.getWorldPosition(new THREE.Vector3()).project(camera)
   const r=canvas.getBoundingClientRect()
   return {x:r.width*(p.x+1)/2,y:r.height*(1-p.y)/2}
 }
 return {draw,project,set:v=>{explode=v;draw()},reset:()=>{zoom=1;yaw=-.26;pitch=.92;draw()}}
}

