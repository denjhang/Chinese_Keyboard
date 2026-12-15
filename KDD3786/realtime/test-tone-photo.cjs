const assert=require('node:assert/strict'),fs=require('node:fs')
const {parts,tonePhoto:t}=require('../KDD3786.json')
const mounted=p=>p.toneMount||p
assert.equal(t.routes.length,21)
const mats=Object.values(parts).filter(p=>p.toneMount)
assert.equal(mats.length,12)
const ic=parts.IC1.toneMount
assert(ic.pads[0][0]>ic.pads[15][0] && ic.pads[0][1]<ic.pads[7][1])
assert.deepEqual(ic.uncertain,[5,6])
for(const [i,r] of [29,26,23,22].entries()){
 const route=t.routes.find(a=>a.net==='F'+(8>>i)&&a.pins.includes('IC1.'+(11+i)))
 assert(route?.pins.includes('R'+r+'.1'))
}
const wires=require('../KDD3786.json').jumpers.filter(j=>j.toneRearPixels)
assert.deepEqual(wires.map(j=>j.id),['JP1','JP2','JP3','JP4'])
const [scale,dx,slope,dy]=t.boardFit
for(const j of wires){
 assert.equal(j.face,'front')
 for(const [i,k] of [0,-1].entries()){
  const [x,y]=j.toneRearPixels[i], [u,v]=j.pixels.at(k), [X,Y]=j.points.at(k)
  const [a,b,c]=t.frontToRear
  const delta=Math.hypot(...[0,1].map(h=>u*a[h]+v*b[h]+c[h]-j.toneRearPixels[i][h]))
  assert(Math.abs(delta-j.residualPx[i])<0.01)
  assert(Math.hypot(X-scale*x-dx,Y-190-scale*(y-slope*x-dy))<0.01)
 }
}
assert(parts.R26.pads[0][0]<parts.R27.pads[0][0])
assert(parts.R26.toneMount.pads[0][0]>parts.R27.toneMount.pads[0][0])
for(const id of ['R26','R27']){
 const m=parts[id].toneMount
 const [k,b]=t.frontXFit
 const error=k*m.frontHole[0]+b-m.rearPixels[0][0]
 assert(Math.abs(error-m.errorX)<.01&&Math.abs(error)<6)
}
const segments=[]
const edge=(p,q,x)=>(q[0]-p[0])*(x[1]-p[1])-(q[1]-p[1])*(x[0]-p[0])
let nearest=Infinity
for(const r of t.routes){
 for(const [j,pin] of r.pins.entries()){
  const [id,k]=pin.split('.'),p=parts[id]
  assert.equal(r.net,p.nets[k-1])
  assert.deepEqual(r.points.at(j?-1:0),mounted(p).pads[k-1])
 }
 for(let i=1;i<r.points.length;i++){
  const a=r.points[i-1],b=r.points[i],dx=b[0]-a[0],dy=b[1]-a[1]
  for(const [n,c,d] of segments)if(n!==r.net)
   assert(!(edge(a,b,c)*edge(a,b,d)<0&&edge(c,d,a)*edge(c,d,b)<0),n+' x '+r.net)
  segments.push([r.net,a,b])
  for(const p of [...mats,parts.K4])mounted(p).pads.forEach(([x,y],j)=>{
   if(p.nets[j]===r.net)return
   const u=Math.min(1,Math.max(0,((x-a[0])*dx+(y-a[1])*dy)/(dx*dx+dy*dy)))
   nearest=Math.min(nearest,Math.hypot(x-a[0]-u*dx,y-a[1]-u*dy))
  })
 }
}
assert(nearest>10)
for(const suffix of ['','-B']){
 const f=fs.readFileSync(__dirname+'/../KDD3786'+suffix+'.glb')
 const doc=JSON.parse(f.toString('utf8',20,20+f.readUInt32LE(12)))
 for(const p of mats){
  const obj=doc.nodes.find(n=>n.extras?.id===p.id)
  assert.deepEqual(obj.extras.pads,(suffix?p:mounted(p)).pads)
  assert(obj.children.length>0)
 }
}
console.log('PASS K4 rear registration, 21 routes, both GLBs, minimum pad clearance to center',nearest)
