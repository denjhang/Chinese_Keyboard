const fs=require('node:fs'),assert=require('node:assert/strict')
const {circuitPlan,makeBoard}=require('../realtime/compile')
const data=require('../KDD3786.json'),solve=require('../transient')
const mod=new WebAssembly.Module(fs.readFileSync(__dirname+'/../realtime/mna.wasm'))
const read=ext=>fs.readFileSync(__dirname+'/../spice/reset-pulse.'+ext,'utf8')
assert(/ngspice-41 done/.test(read('log'))&&!/aborted|^Error:/im.test(read('log')))
const lines=read('dat').trim().split(/\r?\n/)
assert.equal(lines.shift().trim().split(/\s+/).join(' '),'time v(clk3) v(reset) v(s1) v(s2) v(trig) v(chg) v(v9)')
function pulses(rows,j){
 const hits=[]
 let high=false
 for(const r of rows){
  if(r[j]>4.5){
   if(!high)hits.push({start:r[0],peak:0})
   const h=hits.at(-1)
   h.peak=Math.max(h.peak,r[j])
   h.span=r[0]-h.start
  }
  high=r[j]>4.5
 }
 return hits
}
const values=lines.map(s=>s.trim().split(/\s+/).map(Number))
const ng={reset:pulses(values,2),trig:pulses(values,5),chg:pulses(values,6)}
assert.equal(ng.trig.length,2)
assert.equal(ng.reset.length,1)
assert(ng.trig[1].span<2e-7&&ng.trig[0].span>.002)
const runs=[]
for(const rate of [9600,48000,192000]){
 const plan=circuitPlan(data,{tone:0,mode:1,style:5,W1:70,W2:70,W3:75,W4:100,W5:85,rate},solve)
 const m=makeBoard(mod,plan),ids=['RESET','TRIG','CHG'].map(n=>plan.outer.indexOf(n))
 assert(ids.every(i=>i>=0))
 const rows=[]
 for(let i=0;i<.45*rate;i++){
  assert(m.render(1))
  rows.push([(i+1)/rate,Math.max(m.resetSample(),m.voltage(ids[0])),m.voltage(ids[1]),m.voltage(ids[2])])
 }
 const reset=pulses(rows,1),trig=pulses(rows,2),chg=pulses(rows,3)
 console.log(rate,reset,trig,chg)
 assert.equal(reset.length,1)
 assert.equal(trig.length,1)
 assert.equal(chg.length,1)
 assert(Math.abs(trig[0].span-ng.trig[0].span)<.0006)
 runs.push({rate,resetSeconds:plan.setup[9],reset,trig,chg})
}
fs.writeFileSync(__dirname+'/reset-pulse.json',JSON.stringify({ng,runs},null,2))
