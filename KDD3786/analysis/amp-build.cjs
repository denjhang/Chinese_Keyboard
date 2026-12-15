// Use the same compiled board and measurement as the H5 panel.
const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs')
const read=f=>fs.readFileSync(__dirname+'/../'+f,'utf8')
const data=require('../KDD3786.json'),mod=new WebAssembly.Module(fs.readFileSync(__dirname+'/../realtime/mna.wasm'))
const ctx={structuredClone}
vm.runInNewContext(['transient.js','realtime/compile.js','realtime/render.js','realtime/drive-review.js'].map(read).join(';\n'),ctx)
const output=[]
for(const amp of ['drawing','right','both'])for(const load of ['resistor','free','sealed']){
 const plan=ctx.drivePlan(data,90,100,amp,load)
 const caps=plan.components.filter(e=>e[1]===1)
 for(const side of ['L','R']){
  const id='C'+side+'2'
  const [a,b]=data.parts[id].nets.map(k=>plan.outer.indexOf(k))
  assert.equal(caps.filter(e=>!e[0]&&e[2]===a&&e[3]===b).length,data.ampOmissions[amp].includes(id)?0:1)
 }
 const {depth,power,heat,edges,output:wav}=ctx.driveSolve(mod,plan,()=>{})
 assert(depth.every(Number.isFinite)&&power>0&&heat>0&&heat<=power+.01)
 assert(edges>1200&&edges<1400)
 const x=new Int16Array(wav,44)
 const rms=[0,0]
 for(let i=4800;i<19200;i++)for(let j=0;j<2;j++)rms[j]+=(x[2*i+j]*10/32767)**2/14400
 const rms_V=rms.map(Math.sqrt)
 if(load==='resistor')assert(Math.abs(rms[0]/8-power)<.0001)
 const row={amp,load,depth_dB:Array.from(depth),power_W:power,heat_W:heat,rms_V,edges}
 console.log(amp,load,depth.map(x=>x.toFixed(2)),power.toFixed(3),heat.toFixed(3))
 output.push(row)
}
fs.writeFileSync(__dirname+'/amp-build.json',JSON.stringify(output,null,2))
