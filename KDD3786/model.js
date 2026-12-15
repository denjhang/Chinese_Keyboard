const stage=$('stage'),black=n=>[1,3,6,8,10].includes(n%12)
function create(){
 const T=THREE,R=new T.WebGLRenderer({alpha:true,antialias:true}),S=new T.Scene(),C=new T.PerspectiveCamera(30,2,.1,150)
 stage.append(R.domElement);R.setPixelRatio(Math.min(devicePixelRatio,2))
 const sun=new T.DirectionalLight(0xffecd5,2.1);sun.position.set(-6,16,6);S.add(sun,new T.HemisphereLight(0xfffaff,0x9c8160,1.65))
 const gold=0xc49753,ink=0x171619,parts=[],piano=[],sliders=[]
 function box(x,y,z,w,h,d,color,target){
 const m=new T.Mesh(new T.BoxGeometry(w,h,d),new T.MeshStandardMaterial({color,metalness:color===gold?.32:.07,roughness:.42}))
 m.position.set(x,y,z);S.add(m);if(target!==undefined){m.userData.target=target;parts.push(m)}return m
 }
 box(0,0,0,32,1.26,10,gold);box(0,-.51,0,32.04,.09,10.02,0x694828)
 box(0,.68,2,22.15,.12,6,ink)
 for(let x of [-13.53,13.53]){
 box(x,.84,2,4.8,.46,5.94,gold);box(x,1.08,2,4.36,.04,5.52,0x604226)
 for(let i=0;i<17;i++)box(x,1.15,-.63+i*.33,4.39,.16,.205,gold)
 }
 let k=0
 for(let i=0;i<37;i++){
 let b=black(i),x=-11+k+(b?0:.5)
 let m=box(x,b?1.34:.96,b?.73:2,b?.57:.958,b?.42:.49,b?3.39:5.89,b?ink:0xfff9eb,i)
 piano.push([m,m.position.y]);if(!b)k++
 }
 box(0,.99,-3,32,.74,4,gold)
 const cv=document.createElement('canvas');cv.width=4096;cv.height=512
 const g=cv.getContext('2d');g.scale(128,128);g.translate(16,5)
 function txt(s,x,z,size=.19,color='#322014'){g.fillStyle=color;g.font='bold '+size+'px Arial, sans-serif';g.textAlign='center';g.fillText(s,x,z)}
 function frame(x,z,w,h){g.strokeStyle='#85612f';g.lineWidth=.019;g.strokeRect(x-w/2,z-h/2,w,h)}
 g.fillStyle='#103365';g.fillRect(-16,-1.65,32,.65)
 frame(-13.6,-3.31,4.25,2.62);g.fillStyle='#c32524';g.fillRect(-15.5,-4.36,1.4,1.26);txt('◉',-14.8,-3.32,1.09,'#e6d5ac');txt('M O D E L',-12.87,-3.19,.29);txt('KDD3786',-13.03,-2.53,.45)
 txt('中国 · 上海',-13.6,-1.22,.29,'white');txt('SHANGHAI CHINA',13.5,-1.22,.27,'white');txt('𝄞',14.69,-2.79,1.4)
 piano.forEach(([m],i)=>txt(names[i%12].toLowerCase()+(i>=12?Math.floor(i/12):''),m.position.x,-1.23,.19,'white'))
 function slider(id,x,z,len,order){
 let vertical=!order,a={id,x,z,len,order,vertical};sliders.push(a)
 frame(x,z,vertical?.78:len+1.32,vertical?2.6:len>2?2.13:.96)
 box(x,1.385,z,vertical?.28:len+.53,.05,vertical?len+.46:.32,ink,a)
 a.cap=box(x,1.6,z,vertical?.59:1.04,.39,vertical?.99:.61,ink,a)
 a.line=box(x,1.801,z,vertical?.59:.058,.015,vertical?.052:.61,0xf3ead9,a)
 }
 ;['main','acc','mand','tempo'].forEach((id,i)=>{
 let x=-10.3+2.4*i;slider(id,x,-3.3,1.96)
 txt(['main','accomp','mandolin','tempo'][i],x-.87,-2.12,.17)
 for(let j=0;j<8;j++){g.fillStyle='#432812';g.fillRect(x-.7,-4.33+j*.23,.06+.016*j,.14)}
 })
 slider('tone',.43,-3.35,3.28,[5,4,3,2,1,0]);slider('styleSel',5.52,-3.35,3.28,[5,4,3,2,1,0])
 txt('mandolin I             mandolin II',.43,-4.08,.17)
 ;['strings','piccolo','oboe','trumpet','clarinet','organ'].forEach((s,i)=>txt(s,-1.21+i*.656,-2.78+i%2*.23,.155))
 ;['march I','waltz','march II','swing','disco','tango'].forEach((s,i)=>txt(s,3.88+i*.656,i%2?-2.62:-4.03,.17))
 txt('tone',.43,-2.22);txt('rhythm',5.52,-2.22)
 slider('mode',9.54,-2.92,.76,[1,0]);slider('power',12.57,-2.92,.76,[1,0])
 txt('chord                 percus',9.54,-3.53,.17);txt('accomp',9.54,-2.23);txt('on                      off',12.57,-3.53,.17);txt('power',12.57,-2.23)
 let tex=new T.CanvasTexture(cv);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4
 let panel=new T.Mesh(new T.PlaneGeometry(32,4),new T.MeshBasicMaterial({map:tex,transparent:true}))
 panel.rotation.x=-Math.PI/2;panel.position.set(0,1.37,-3);S.add(panel)
 let leds=[10.28,11.78].map(x=>{let l=new T.Mesh(new T.SphereGeometry(.154),new T.MeshStandardMaterial());l.position.set(x,1.42,-4.21);S.add(l);return l})
 let yaw=0,elev=1.13,scale=1,focus=0,w,h,old=''
 const drags=new Map()
 const ray=new T.Raycaster(),plane=new T.Plane(new T.Vector3(0,1,0),-1.6)
 function aim(e){let r=R.domElement.getBoundingClientRect();ray.setFromCamera({x:(e.clientX-r.left)/r.width*2-1,y:1-(e.clientY-r.top)/r.height*2},C);return ray.intersectObjects(parts,false)[0]?.object.userData.target}
 function adjust(a){
 let p=ray.ray.intersectPlane(plane,new T.Vector3());if(!p)return
 let u=Math.min(1,Math.max(0,.5+(a.vertical?a.z-p.z:p.x-a.x)/a.len)),el=$(a.id)
 if(a.id==='power'){power(a.order[Math.round(u)]===1);return}
 if(a.vertical)el.value=+el.min+u*((+el.max||100)-el.min)
 else el.selectedIndex=a.order[Math.round(u*(a.order.length-1))]
 el.dispatchEvent(new Event('input'))
 }
 let dom=R.domElement
 dom.style.touchAction='none'
 dom.onpointerdown=e=>{let t=aim(e);dom.setPointerCapture(e.pointerId);drags.set(e.pointerId,{t,x:e.clientX,y:e.clientY})
 if(typeof t==='number')contactInput(e.pointerId,t);else if(t)adjust(t)}
 dom.onpointermove=e=>{
 const drag=drags.get(e.pointerId)
 let t=aim(e);dom.style.cursor=t===undefined?'grab':'pointer';if(!drag)return
 if(drag.t===undefined){yaw-=(e.clientX-drag.x)*.009;elev=Math.max(.13,Math.min(1.56,elev+(e.clientY-drag.y)*.009));drag.x=e.clientX;drag.y=e.clientY}
 else if(typeof drag.t==='number'){if(typeof t==='number'&&t!==drag.t){drag.t=t;contactInput(e.pointerId,t)}}else adjust(drag.t)}
 dom.onlostpointercapture=e=>{
  const t=drags.get(e.pointerId)?.t;drags.delete(e.pointerId)
  if(typeof t==='number')contactInput(e.pointerId)
  else if(t?.id&&t.id!=='power')$(t.id).dispatchEvent(new Event('change'))
 }
 dom.onwheel=e=>{
 e.preventDefault();aim(e)
 let p=ray.ray.intersectPlane(plane,new T.Vector3()),next=Math.min(4,Math.max(.56,scale*Math.exp(-e.deltaY*.001)))
 if(p)focus=Math.max(-14,Math.min(14,focus+(p.x-focus)*(1-scale/next)))
 scale=next;if(scale<=1)focus=0}
 $('reset').onclick=()=>{yaw=0;elev=1.13;scale=1;focus=0}
 function render(){
 requestAnimationFrame(render);if(!stage.clientWidth)return
 if(w!==stage.clientWidth||h!==stage.clientHeight){w=stage.clientWidth;h=stage.clientHeight;R.setSize(w,h,false);C.aspect=w/h;C.updateProjectionMatrix();old=''}
 const down=new Set(depressed.values())
 let state=[yaw,elev,scale,held,powered,clock,step,...lamps,...sliders.map(a=>$(a.id).value),'keys',...down].join('/')
 if(state===old)return;old=state
 let d=(Math.max(6.1,17.3/C.aspect)/.268+2.3)/scale
 C.position.set(focus+d*Math.cos(elev)*Math.sin(yaw),.72+d*Math.sin(elev),d*Math.cos(elev)*Math.cos(yaw));C.lookAt(focus,.72,0)
 piano.forEach(([m,y],i)=>{const on=down.size?down.has(i):i===held;m.position.y=y-(on?.1:0);m.rotation.x=on?.047:0})
 sliders.forEach(a=>{let el=$(a.id),u=a.vertical?(el.value-el.min)/((+el.max||100)-el.min):a.order.indexOf(a.id==='power'?+powered:el.selectedIndex)/(a.order.length-1)
 for(let m of [a.cap,a.line]){if(a.vertical)m.position.z=a.z+(.5-u)*a.len;else m.position.x=a.x+(u-.5)*a.len}})
 leds.forEach((l,i)=>{l.material.color.set(i?0x801416:0x08552a);l.material.emissive.set(powered&&clock&&lamps[i]?(i?0xff1212:0x28fa54):0)})
 R.render(S,C)
 }
 render()
}
try{create()}catch(err){
 console.warn(err);stage.innerHTML='<div id="fallback"></div>'
 for(let n=0;n<37;n++){let b=document.createElement('button');b.textContent=names[n%12];if(black(n))b.className='dark';b.style.touchAction='none';b.onpointerdown=e=>{b.setPointerCapture(e.pointerId);contactInput(e.pointerId,n)};b.onlostpointercapture=e=>contactInput(e.pointerId);$('fallback').append(b)}
 $('fallback').insertAdjacentHTML('afterend','<div id=status>WebGL 不可用 · 简化键盘</div>')
}
