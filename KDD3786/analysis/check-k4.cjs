// Validate B-sheet lands separately from A-sheet detent names.
const fs=require('node:fs'),assert=require('node:assert/strict')
const {circuitPlan,makeBoard}=require('../realtime/compile'),solve=require('../transient'),data=require('../KDD3786.json')
const mod=new WebAssembly.Module(fs.readFileSync(__dirname+'/../realtime/mna.wasm'))
const {K4,R30,R31}=data.parts
assert(R30.pads[1][0]<R31.pads[1][0])
assert.deepEqual(K4.pads.slice(0,6).map(p=>p[0]),[619,544,467,392,317,242])
const results=[]
const rms=x=>Math.sqrt(x.reduce((s,v)=>s+v*v,0)/x.length)
for(let tone=0;tone<6;tone++){
 const active=K4.contacts.filter(e=>e[2].includes(tone))
 const nets=active.map(([i,j])=>[K4.nets[i],K4.nets[j]])
 assert.deepEqual(nets,[[tone===5?'BRIGHT':'PICK',['T1','T2','T3','T6','T5','T6'][tone]],['PLUCK',tone<3?'T6':'T3']])
 for(const [i,j] of active)for(const p of [i,j])assert(Math.abs(K4.pads[tone][0]-K4.pads[p][0])<K4.lands[p][0]/2)
 const prefix=__dirname+'/../spice/k4-'+(tone+1)
 const deck=fs.readFileSync(prefix+'.cir','utf8')
 const switches=deck.split(/\r?\n/).filter(s=>s.startsWith('RK4_')&&Number(s.split(' ').at(-1))<1)
 assert.deepEqual(switches.map(s=>s.split(' ').slice(1,3)),nets)
 const lines=fs.readFileSync(prefix+'.dat','utf8').trim().split(/\r?\n/)
 const names=lines.shift().trim().toUpperCase().split(/\s+/)
 const ref=lines.slice(500,-1).map(line=>line.trim().split(/\s+/).map(Number))
 assert.equal(ref.length,17000)
 for(const rate of [48000,192000]){
 const opts={rate,tone,mode:1,style:5,W1:85,W2:0,W3:45,W4:85,W5:50}
 const plan=circuitPlan(data,opts,solve),m=makeBoard(mod,plan)
 assert.equal(m.specialization(),3)
 const signals=['PICK','BRIGHT','PLUCK','MELODY','T3','T6','V9,LSP','V9,RSP']
 const ids=signals.map(s=>plan.outer.indexOf(s))
 assert(m.render(rate/1000));m.press(21)
 const audio=signals.map(()=>[])
 for(let k=0;k<34*rate/1000;k++){
  const ptr=m.render(1);assert(ptr)
  const pair=new Float64Array(m.memory.buffer,ptr,2)
  ids.forEach((id,j)=>audio[j].push(j<6?m.voltage(id):pair[j-6]))
 }
 const stats={}
 signals.forEach((s,i)=>{
  const col=names.indexOf('V('+s+')')
  assert(col>0)
  const ng=rms(ref.map(r=>r[col])),wasm=rms(audio[i])
  assert(Number.isFinite(ng+wasm))
  stats[s]={ng,wasm,dB:ng>1e-4&&wasm>1e-4?20*Math.log10(wasm/ng):null}
 })
 const target=signals.indexOf(nets[1][1])
 const tracking=rms(audio[2].map((x,j)=>x-audio[target][j]))
 assert(tracking<.001)
 const spiceEdges=ref.filter((r,i)=>i&&ref[i-1][1]<=4.5&&r[1]>4.5).length
 assert(Math.abs(m.edges()-spiceEdges)<=1)
 results.push({tone:tone+1,rate,nets,edges:m.edges(),spiceEdges,tracking,stats})
 console.log(tone+1,rate,m.edges(),nets.flat().join(' '),...signals.map(s=>stats[s].dB?.toFixed(2)))
 }
}
fs.writeFileSync(__dirname+'/k4-check.json',JSON.stringify(results,null,2))
