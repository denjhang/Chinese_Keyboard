const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict')
const read=f=>fs.readFileSync(__dirname+'/../'+f,'utf8')
const els={},urls=new Map()
let seq=0,last
function el(id){return els[id]??={value:0,pause(){},get valueAsNumber(){return +this.value}}}
class Worker{
 constructor(url){this.source=urls.get(url)}
 terminate(){}
 postMessage(data){
  const scope={postMessage:d=>{if(!('progress' in d))last=d;this.onmessage({data:d})}}
  vm.runInNewContext(this.source,scope)
  scope.onmessage({data})
 }
}
const ctx={Worker,structuredClone,atob,document:{getElementById:el},
 Blob:class{constructor(items){this.body=items[0]}},
 URL:{createObjectURL:b=>{const key='blob:'+seq++;urls.set(key,b.body);return key},revokeObjectURL:key=>urls.delete(key)}}
vm.runInNewContext(['circuit.js','transient.js','realtime/wasm.js','realtime/compile.js','realtime/render.js','analysis/drive-data.js','realtime/drive-review.js'].map(read).join(';\n')+';this.rows=driveData;this.cad=CAD',ctx)
const snapshot=JSON.stringify(ctx.cad)
assert.equal(ctx.rows.length,14)
for(const i of [6,8,13]){
 const [bf,w,...expected]=ctx.rows[i]
 el('driveTable').onclick({target:{closest:()=>({dataset:{case:i}})}})
 assert.equal(el('driveBF').value,bf);assert.equal(el('driveLevel').value,w)
 last=null
 el('driveRun').onclick()
 assert(last?.output,el('driveStatus').textContent)
 const wav=Buffer.from(urls.get(el('driveSave').href))
 assert.equal(wav.toString('ascii',0,4),'RIFF')
 assert.equal(wav.length,96044)
 assert.equal(last.scale,10)
 assert.equal(last.edges,1288)
 const got=[...last.depth,last.power]
 got.forEach((v,j)=>assert(Math.abs(v-expected[j])<.001,[i,j,v,expected[j]].join(' ')))
 assert.equal(urls.size,1)
}
el('driveBuild').value='both';el('driveLoad').value='sealed'
el('driveBF').value=90;el('driveLevel').value=100
last=null;el('driveRun').onclick()
const sealed=JSON.parse(read('analysis/amp-build.json')).find(x=>x.amp==='both'&&x.load==='sealed')
assert(last?.output&&Math.abs(last.heat-sealed.heat_W)<1e-6&&Math.abs(last.power-sealed.power_W)<1e-6)
assert(last.heat<last.power)
assert.equal(JSON.stringify(ctx.cad),snapshot)
// Compare two representations of a nominal 1500 ohm W5, without rounding
// either case. Record sensitivity separately from the regression checks.
const near=vm.runInNewContext(`(()=>{
 const module=new WebAssembly.Module(Uint8Array.from(atob(KDD_WASM),c=>c.charCodeAt(0)))
 const plan=drivePlan(CAD,90,100)
 const e=plan.components.find(e=>!e[0]&&!e[1]&&['VO4','VO5'].every(n=>e.slice(2,4).includes(plan.outer.indexOf(n))))
 const g=e[5]
 e[5]=1/1500
 const {depth,power,edges}=driveSolve(module,plan,()=>{})
 return {fromSlider:g,fixed:e[5],depth,power,edges}
})()`,ctx)
assert(near.depth.every(Number.isFinite))
const sensitivity={slider:ctx.rows[6].slice(2),fixed:near,depth_delta_dB:near.depth.map((x,i)=>x-ctx.rows[6][i+2])}
fs.writeFileSync(__dirname+'/../analysis/drive-rounding.json',JSON.stringify(sensitivity,null,2))
const d=JSON.parse(read('analysis/gate-results.json'))
for(const tag of ['reference','Q92-BF-55'])for(const side of ['left','right']){
 const e=d.ng[tag].wasm_error[side]
 assert(Math.abs(e.rms_dB)<.25&&Math.abs(e.depth_dB)<.3)
}
console.log('PASS 4 Worker renders, 14 settings, sealed load, stereo WAV, ngspice errors')
