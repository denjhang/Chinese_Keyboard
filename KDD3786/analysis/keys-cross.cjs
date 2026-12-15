const fs=require('node:fs'),assert=require('node:assert/strict')
const {circuitPlan,makeBoard}=require('../realtime/compile')
const d=require('../KDD3786.json'),solve=require('../transient')
const mod=new WebAssembly.Module(fs.readFileSync(__dirname+'/../realtime/mna.wasm'))
const {opt,rows}=require('./keys-2A-candidate.json')
const results=[]
const keys=process.argv.length>2?process.argv.slice(2).map(Number):[1,21,37]
for(const [scale,substeps] of [[1,16],[2,8],[4,4],[1,32],[1,64]])for(const key of keys){
 const rate=48000*scale
 const plan=circuitPlan(d,{...opt,rate,substeps,candidate2A:true},solve)
 const m=makeBoard(mod,plan)
 const [v,l,r]=['V9','LSP','RSP'].map(n=>plan.outer.indexOf(n))
 assert(Math.min(v,l,r)>=0)
 let L=0,R=0
 let before
 const crossings=[]
 let prevClk=0
 const trace=new Float64Array(m.memory.buffer,m.probes(),1)
 for(let i=0;i<11520*scale;i++){
  if(i===48*scale){before=m.edges();m.press(key)}
  assert(m.render(1))
  const clk=trace[0]
  if(i>=960*scale&&prevClk<4.5&&clk>=4.5)crossings.push(i)
  prevClk=clk
  if(i>=960*scale){
   L+=(m.voltage(v)-m.voltage(l))**2
   R+=(m.voltage(v)-m.voltage(r))**2
  }
 }
 const lines=fs.readFileSync(__dirname+'/../spice/keys2a-'+key+'.dat','utf8').trim().split(/\r?\n/)
 assert.equal(lines.length,120002)
 assert(lines.shift().trim().split(/\s+/).slice(1).join(' ')==='v(clk1) v(f1) v(v9,lsp) v(v9,rsp)')
 let left=0,right=0,prev=0
 const times=[]
 for(const line of lines.slice(10000,-1)){
  const [t,clk,f1,a,b]=line.trim().split(/\s+/).map(Number)
  if(prev<4.5&&clk>=4.5&&t>.02)times.push(t)
  prev=clk;left+=a*a;right+=b*b
 }
 const ngHz=(times.length-1)/(times.at(-1)-times[0])/16
 const wasmHz=rate/16*(crossings.length-1)/(crossings.at(-1)-crossings[0])
 if(scale===1&&substeps===16){
  assert(m.render(48))
  assert.equal(m.edges()-before,rows[key-1].edges)
 }
 const db=(x,y)=>10*Math.log10(x/(10560*scale)/(y/110000))
 const row={key,rate,substeps,ngHz,wasmHz,cents:1200*Math.log2(wasmHz/ngHz),left_dB:db(L,left),right_dB:db(R,right)}
 console.log(row)
 assert(Object.values(row).every(Number.isFinite))
 results.push(row)
}
if(process.argv.length===2)fs.writeFileSync(__dirname+'/keys-cross.json',JSON.stringify(results,null,2))
