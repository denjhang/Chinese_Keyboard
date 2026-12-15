const fs=require('node:fs'),assert=require('node:assert/strict')
const {circuitPlan,makeBoard}=require('../realtime/compile')
const data=require('../KDD3786.json'),solver=require('../transient')
const mod=new WebAssembly.Module(fs.readFileSync(__dirname+'/../realtime/mna.wasm'))
const names=['TEMPO','CLK3','VIB','ME','V9','S0','S1']
const opt={rate:48000,tone:0,mode:1,style:5,W1:70,W2:70,W3:75,W4:100,W5:85}
function measure(rows){
 const events=names.map(()=>[])
 for(let i=1;i<rows.length;i++){
  const a=rows[i-1],b=rows[i]
  for(let j=1;j<=names.length;j++)
   if(a[j]<a[5]/2&&b[j]>=b[5]/2)events[j-1].push(b[0]*1000)
 }
 const freq=x=>x.length<2?null:1000*(x.length-1)/(x.at(-1)-x[0])
 const [raw,filtered,vib]=events
 const delays=raw.map(t=>filtered.find(s=>s>=t)-t).filter(Number.isFinite)
 const result={tempoHz:freq(raw),vibHz:freq(vib),delays,raw,filtered,vib,s0:events[5],s1:events[6]}
 console.log(result.tempoHz,result.vibHz,delays,result.s1)
 return result
}
function run(options,ms){
 const plan=circuitPlan(data,options,solver),m=makeBoard(mod,plan)
 const ids=names.map(n=>plan.outer.indexOf(n))
 assert(ids.every(i=>i>=0)&&plan.pins[23]===ids[1])
 const rows=[]
 for(let i=1;i<=ms*48;i++){
  assert(m.render(1))
  rows.push([i/options.rate,...ids.map(id=>m.voltage(id))])
 }
 return measure(rows)
}
const results={opt,photo:run(opt,1200),mid:run({...opt,W5:50},1200),slow:run({...opt,W3:45},1200)}
const raw=fs.readFileSync(__dirname+'/../spice/tempo_rc.dat','utf8').trim().split(/\r?\n/)
assert.equal(raw.shift().trim().toUpperCase().split(/\s+/).slice(1).join(' '),names.map(n=>'V('+n+')').join(' '))
assert.equal(raw.length,40001)
results.ng=measure(raw.map(s=>s.trim().split(/\s+/).map(Number)))
const {photo,mid,slow,ng}=results
for(const x of [photo,mid,slow,ng]){
 assert(x.delays.length&&x.delays.every(d=>d>.6&&d<.85))
 assert(x.s1.length)
}
assert(Math.abs(photo.vibHz/ng.vibHz-1)<.05)
assert(Math.abs(photo.tempoHz/ng.tempoHz-1)<.01)
assert(Math.abs(photo.delays[0]-ng.delays[0])<.04)
assert(photo.vibHz>1.3*mid.vibHz&&Math.abs(photo.tempoHz/mid.tempoHz-1)<.02)
assert(photo.tempoHz>1.3*slow.tempoHz&&Math.abs(photo.vibHz/slow.vibHz-1)<.02)
fs.writeFileSync(__dirname+'/tempo-rc.json',JSON.stringify(results,null,2))
