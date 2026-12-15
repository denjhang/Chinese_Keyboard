const fs=require('node:fs'),assert=require('node:assert/strict')
const {circuitPlan,makeBoard}=require('../realtime/compile'),solve=require('../transient')
const data=require('../KDD3786.json'),{opt,C91_F}=require('./organ-mix.json').mix_photo
const mod=new WebAssembly.Module(fs.readFileSync(__dirname+'/../realtime/mna.wasm'))
data.parts.C91.params.F=C91_F
for(const rate of [48000,96000,192000]){
 const plan=circuitPlan(data,{...opt,rate},solve),m=makeBoard(mod,plan)
 const ids=['VIB','ME','MG'].map(n=>plan.outer.indexOf(n))
 assert(ids.every(i=>i>=0))
 const out=new Float64Array(rate/2*ids.length)
 for(let i=0;i<rate/2;i++){
  if(i===rate/1000)m.press(21)
  assert(m.render(1))
  ids.forEach((id,k)=>out[i*3+k]=m.voltage(id))
 }
 assert(m.residual()<=1e-8&&out.every(Number.isFinite))
 fs.writeFileSync(__dirname+'/gate-charge-'+rate+'.bin',Buffer.from(out.buffer))
 console.log(rate,m.edges(),m.residual())
}
