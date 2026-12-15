// 1 ms before closure, 34 ms held. Compare AC RMS, excluding the DC offset.
const fs=require('node:fs'),assert=require('node:assert/strict')
const {circuitPlan,makeBoard}=require('../realtime/compile')
const data=require('../KDD3786.json'),solve=require('../transient')
const mod=new WebAssembly.Module(fs.readFileSync(__dirname+'/../realtime/mna.wasm'))
const nodes=['PLUCK','MP','MO','V9,LSP','V9,RSP','MELODY','W1_OPEN','RINPUT','RIN','ROUT']
const ac=x=>{
 const mean=x.reduce((a,b)=>a+b,0)/x.length
 return Math.sqrt(x.reduce((a,b)=>a+(b-mean)**2,0)/x.length)
}
function run(tone,cut){
 const opts={rate:48000,tone,mode:1,style:5,W1:85,W2:0,W3:45,W4:85,W5:50,cuts:cut?[cut]:[]}
 const p=circuitPlan(data,opts,solve),m=makeBoard(mod,p)
 if(cut!=='MELODY')assert.equal(m.specialization(),3)
 assert(m.render(48));m.press(21)
 const observed=cut==='MELODY'?nodes:nodes.slice(0,5)
 const tracks=observed.map(()=>[])
 const ids=observed.map(s=>p.outer.indexOf(s))
 assert(ids.every((i,j)=>i>=0||j===3||j===4))
 for(let i=0;i<1632;i++){
  const addr=m.render(1);assert(addr)
  const v=new Float64Array(m.memory.buffer,addr,2)
  ids.forEach((id,j)=>{if(j!==3&&j!==4)tracks[j].push(m.voltage(id))})
  tracks[3].push(v[0]);tracks[4].push(v[1])
 }
 return tracks.map(ac)
}
function spice(cut){
 const lines=fs.readFileSync(__dirname+'/../spice/cut-'+cut+'.dat','utf8').trim().split(/\r?\n/)
 const header=lines.shift().toUpperCase().split(/\s+/)
 const rows=lines.slice(500,-1).map(line=>line.trim().split(/\s+/).map(Number))
 assert.equal(rows.length,17000)
 return nodes.slice(0,cut==='MELODY'?10:5).map(n=>{const i=header.indexOf('V('+n+')');assert(i>0);return ac(rows.map(r=>r[i]))})
}
const rows=[]
for(let tone=0;tone<6;tone++){
 const base=run(tone,null)
 for(const cut of ['BJ6','BJ3','PLUCK']){
  const volts=run(tone,cut)
  const active=cut==='PLUCK'||cut===(tone<3?'BJ6':'BJ3')
  const ratio=volts[0]/base[0]
  const ref=(tone===0&&cut!=='BJ3'||tone===3&&cut==='BJ3')?spice(cut):null
  const speakerError_dB=ref?volts.slice(3).map((v,j)=>20*Math.log10(v/ref[3+j])):null
  console.log(tone+1,cut,ratio.toFixed(4),volts.slice(3).map(v=>v.toFixed(4)),speakerError_dB)
  rows.push({detent:tone+1,cut,active,base,volts,ratio,ref,speakerError_dB})
 }
}
const melody=[]
for(let tone=0;tone<6;tone++){
 const volts=run(tone,'MELODY'),base=rows[3*tone].base
 const ref=tone===0?spice('MELODY'):null
 const speakerError_dB=ref?volts.slice(3,5).map((v,j)=>20*Math.log10(v/ref[3+j])):null
 const delta_dB=volts.slice(3,5).map((v,j)=>20*Math.log10(v/base[3+j]))
 melody.push({detent:tone+1,base,volts,ref,delta_dB,speakerError_dB})
 console.log(tone+1,'MELODY',delta_dB,speakerError_dB)
 assert(volts.every(Number.isFinite)&&volts[5]>.01&&volts[6]<.01*volts[5])
 assert(delta_dB[1]<-15&&Math.abs(delta_dB[0])<1)
 if(ref)assert(speakerError_dB.every(e=>Math.abs(e)<.5))
}
fs.writeFileSync(__dirname+'/link-cuts.json',JSON.stringify({nodes:nodes.slice(0,5),rows,melodyNodes:nodes,melody},null,2))
for(const r of rows){
 assert(r.volts.every(Number.isFinite))
 assert(r.active?r.ratio<.1:Math.abs(1-r.ratio)<.01)
 if(r.speakerError_dB)assert(r.speakerError_dB.every(e=>Math.abs(e)<.5))
}
