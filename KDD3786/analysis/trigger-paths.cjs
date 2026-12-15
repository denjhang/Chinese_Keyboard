// Pair edges by their order. Each engine runs its own RC oscillator.
const fs=require('node:fs'),assert=require('node:assert/strict')
const board=require('../KDD3786.json'),solve=require('../transient')
const {makeBoard,circuitPlan}=require('../realtime/compile')
const mod=new WebAssembly.Module(fs.readFileSync(__dirname+'/../realtime/mna.wasm'))
const report=[]
function inspect(rows,nodes,mode,fs){
 const col=n=>{const i=nodes.indexOf(n);assert(i>=0,n);return i}
 const clk=col('CLK3'),v9=col('V9'),trig=col('TRIG'),down=col('BEATP')
 const a=col(mode?'CHG':'CYM'),b=col(mode?'CHORD':'DRUM')
 let edges=[],drop=0
 for(let i=1;i<rows.length;i++){
  const x=rows[i],p=rows[i-1]
  if(x[clk]>x[v9]/2&&p[clk]<=p[v9]/2)edges.push(i)
  drop=Math.max(drop,Math.abs(x[a]-x[trig]),Math.abs(x[b]-x[down]))
 }
 assert(edges.length>=9,'too few autonomous clock edges '+edges.length)
 const beats=edges.slice(0,8).map((start,i)=>{
  const window=rows.slice(start,edges[i+1])
  const peak=n=>window.reduce((s,x)=>Math.max(s,x[col(n)]),-Infinity)
  const p=[0,1,2,3].map(j=>peak('P'+j))
  const active=p.flatMap((v,j)=>v>4.5?[j]:[])
  const high=window.filter(x=>x[trig]>4.5).length
  const d=col('DOWN')
  const downEdges=window.filter((x,k)=>x[d]>4.5&&rows[start+k-1][d]<=4.5).length
  return {count:(i+1)%8,start_ms:1000*(start+1)/fs,active,p,trigger:peak('TRIG'),
   high_ms:1000*high/fs,downEdges,down:peak('DOWN'),beatp:peak('BEATP')}
 })
 return {beats,drop,cycle_ms:1000*(edges[8]-edges[0])/fs}
}
for(let style=0;style<2;style++){
 const file=ext=>fs.readFileSync(__dirname+'/../spice/trigger-'+style+'.'+ext,'utf8')
 const log=file('log')
 assert(/ngspice-41 done/.test(log)&&!/aborted|^Error:/im.test(log))
 const config=JSON.parse(file('json')),{nodes,mode,ms,knobs}=config
 const lines=file('dat').trim().split(/\r?\n/)
 assert.deepEqual(lines.shift().trim().toLowerCase().split(/\s+/),['time',...nodes.map(n=>'v('+n.toLowerCase()+')')])
 assert.equal(lines.length,ms*50+1)
 const ng=inspect(lines.slice(1).map((line,i)=>{
  const [t,...v]=line.trim().split(/\s+/).map(Number)
  assert(Math.abs(t-(i+1)/50000)<1e-9&&v.length===nodes.length)
  return v
 }),nodes,mode,50000)
 const [W1,W2,W3,W4,W5]=knobs,rate=48000
 const plan=circuitPlan(board,{mode,style,W1,W2,W3,W4,W5,rate},solve)
 const m=makeBoard(mod,plan),ids=nodes.map(n=>plan.outer.indexOf(n))
 assert(ids.every(id=>id>=0))
 const rows=[]
 for(let i=0;i<ms*48;i++){
  assert(m.render(1))
  rows.push(ids.map(j=>m.voltage(j)))
 }
 const wasm=inspect(rows,nodes,mode,rate)
 for(const r of [ng,wasm]){
  console.log(style,r.cycle_ms,r.drop,r.beats.map(x=>[x.count,x.active,x.high_ms,x.down.toFixed(2)]))
  for(const x of r.beats){
   const j=[1,2,6,3].indexOf(x.count)
   const hit=j>=0&&x.count!==(style?1:2)
   assert.deepEqual(x.active,hit?[j]:[])
   assert.equal(x.high_ms>0,hit)
   assert.equal(x.downEdges,Number(x.count===4||x.count===0))
  }
  assert(r.drop<.01)
 }
 const peakError=Math.max(...ng.beats.map((x,i)=>Math.abs(x.trigger-wasm.beats[i].trigger)))
 const widthError=Math.max(...ng.beats.map((x,i)=>Math.abs(x.high_ms-wasm.beats[i].high_ms)))
 const cycleError=100*(wasm.cycle_ms/ng.cycle_ms-1)
 report.push({style,mode,ng,wasm,peakError,widthError,cycleError})
 console.log({peakError,widthError,cycleError})
}
fs.writeFileSync(__dirname+'/trigger-paths.json',JSON.stringify(report,null,2))
fs.writeFileSync(__dirname+'/trigger-data.js','const triggerRuns='+JSON.stringify(report)+';')
