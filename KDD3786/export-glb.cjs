// Bake the same meshes used in the interactive viewer. No WebGL context required.
const fs=require('node:fs'),T=require('./three.js'),assert=require('node:assert')
const read=f=>fs.readFileSync(f,'utf8')
const layout=read('bench.js')
const paper=process.argv.includes('--paper')
const lib=[read('circuit.js'),read('copper.js'),read('engine.js'),read('assembly3d.js'),
 'const parts=Object.values(CAD.parts),wires=CAD.wires;',
 layout.slice(layout.indexOf('const positions='),layout.indexOf(' let view=')),
 layout.slice(layout.indexOf(' function shape('),layout.indexOf(' function board(s)')),
 'const stage=assembly3D(root,{parts,positions,sizes,pos,shape,wires,paper:'+paper+'});stage.select({},null,false);return CAD'].join('\n;')
let scene
const draw=new Function('THREE','ResizeObserver','devicePixelRatio','val','idx','powered','root',lib)
const data=draw({...T,WebGLRenderer:class{domElement={};setPixelRatio(){}setSize(){}render(s){scene=s}}},class{observe(){}},1,id=>({main:65,acc:45,tempo:112,mand:0})[id],()=>0,true,{append(){},clientWidth:1300,clientHeight:800})
scene.updateMatrixWorld()
const doc={asset:{version:'2.0',generator:'KDD3786 board inspector'},scene:0,scenes:[{nodes:[0]}],nodes:[{name:'KDD3786',children:[],scale:[.0001337,.0001337,.0001337],extras:{scaleNote:'visual estimate based on DIP pad pitch. Not a manufacturing model.'}}],meshes:[],materials:[],bufferViews:[],accessors:[],buffers:[]}
const push=(a,v)=>a.push(v)-1
function group(name,parent=0,extras={}){
 let n=push(doc.nodes,{name,children:[],extras});doc.nodes[parent].children.push(n);return n
}
const boards={R:group('节奏板 R'),M:group('旋律板 M'),X:group('键床及外接 X')},leads=group('跨板与外接线束')
const refs={}
for(let p of Object.values(data.parts)){
 const mounted=!paper&&p.photoReference?{...p,diagramPads:p.pads,pads:[],origin:p.photoReference,referenceOnly:true}:!paper&&p.toneMount?{...p,diagramPads:p.pads,...p.toneMount}:!paper&&p.gateMount?{...p,diagramPads:p.pads,...p.gateMount}:!paper&&p.rearMount?{...p,diagramPads:p.pads,...p.rearMount,face:'焊接面'}:p
 refs[p.id]=group(p.id+' '+p.value,boards[p.board],mounted)
}
const chunks=[],cache=new Map(),palette=new Map(),meshes=new Map()
let bytes=0
function accessor(a,target){
 if(cache.has(a))return cache.get(a)
 let buffer=Buffer.from(a.array.buffer,a.array.byteOffset,a.array.byteLength)
 let i=push(doc.bufferViews,{buffer:0,byteOffset:bytes,byteLength:buffer.length,target})
 let gap=(-buffer.length)&3;chunks.push(buffer,Buffer.alloc(gap));bytes+=buffer.length+gap
 let obj={bufferView:i,componentType:a.array instanceof Float32Array?5126:a.array instanceof Uint32Array?5125:5123,count:a.count,type:a.itemSize===3?'VEC3':'SCALAR'}
 if(a.itemSize===3){let b=new T.Box3().setFromBufferAttribute(a);obj.min=b.min.toArray();obj.max=b.max.toArray()}
 let id=push(doc.accessors,obj);cache.set(a,id);return id
}
function save(geo,c,matrix,parent,name){
 let hex=new T.Color(c).getHexString(),key=geo.uuid+hex
 if(!palette.has(hex))palette.set(hex,push(doc.materials,{name:hex,doubleSided:true,pbrMetallicRoughness:{baseColorFactor:[...new T.Color(c).toArray(),1],metallicFactor:.14,roughnessFactor:.56}}))
 if(!meshes.has(key)){
 let prim={attributes:{POSITION:accessor(geo.attributes.position,34962),NORMAL:accessor(geo.attributes.normal,34962)},material:palette.get(hex)}
 if(geo.index)prim.indices=accessor(geo.index,34963)
 meshes.set(key,push(doc.meshes,{primitives:[prim]}))
 }
 assert(matrix.elements.every(Number.isFinite))
 doc.nodes[parent].children.push(push(doc.nodes,{mesh:meshes.get(key),matrix:matrix.toArray(),name}))
}
let i=0
for(let m of scene.children.filter(m=>m.isMesh)){
 if(m.isInstancedMesh){for(let item of m.userData.items)save(m.geometry,item.color,item.matrix,refs[item.id],item.id+(item.n?' · '+item.n:''))}
 else if(m.userData.photoMask)save(m.geometry,m.material.color,m.matrixWorld,boards[m.userData.photoMask],"实拍区 · 局部阻焊层")
 else if(m.userData.joint)save(m.geometry,m.material.color,m.matrixWorld,leads,"焊点")
 else if(m.userData.front)save(m.geometry,m.material.color,m.matrixWorld,leads,m.name+" · 元件面")
 else if(m.userData.net)save(m.geometry,m.material.color,m.matrixWorld,leads,m.userData.net)
 else {let board=['M','M','M','R','R','R','X'][i++];save(m.geometry,m.material.color,m.matrixWorld,boards[board],m.geometry.type==='ShapeGeometry'?(i%3===2?'阻焊层':'铜箔轮廓'):'基板')}
}
for(let n of doc.nodes)if(n.children)assert(n.children.length,n.name)
doc.buffers.push({byteLength:bytes})
let json=Buffer.from(JSON.stringify(doc));json=Buffer.concat([json,Buffer.alloc((-json.length)&3,32)])
const u=n=>{let b=Buffer.alloc(4);b.writeUInt32LE(n);return b}
let size=28+json.length+bytes
const out=Buffer.concat([Buffer.from('glTF'),u(2),u(size),u(json.length),Buffer.from('JSON'),json,u(bytes),Buffer.from('BIN\0'),...chunks])
assert.equal(out.length,size)
fs.writeFileSync(paper?'KDD3786-B.glb':'KDD3786.glb',out)
console.log(size,doc.nodes.length,doc.meshes.length)
