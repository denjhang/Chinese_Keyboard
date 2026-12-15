// Short the passive driver's coil to itself in an isolated test fixture.
// Its only mechanical excitation is the pressure from the other diaphragm.
const assert=require('node:assert/strict'),fs=require('node:fs')
const {circuitPlan,makeBoard}=require('./compile'),data=require('../KDD3786.json'),solve=require('../transient')
const mod=new WebAssembly.Module(fs.readFileSync(__dirname+'/mna.wasm'))
for(const driven of [0,1]){
 const plan=circuitPlan(data,{speaker:'shared',rate:48000,tone:0,mode:1,style:5},solve)
 const passive=plan.speakers[1-driven]
 passive[0]=passive[1]
 function peak(mutualK){
  const m=makeBoard(mod,{...plan,mutualK})
  m.press(21)
  assert(m.render(2400))
  const motion=new Float64Array(m.memory.buffer,m.cones(),4800)
  assert(m.residual()<=1e-8)
  return Math.max(...motion.filter((v,i)=>i%2!==driven).map(Math.abs))
 }
 assert.equal(peak(0),0)
 const value=peak(plan.mutualK)
 assert(value>1e-6&&Number.isFinite(value))
 assert.throws(()=>makeBoard(mod,{...plan,mutualK:1e9}))
 console.log('Passive velocity m/s',1-driven,value)
}
