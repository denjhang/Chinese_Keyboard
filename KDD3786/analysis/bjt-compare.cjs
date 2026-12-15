// Compare duration statistics, since the two free-running clocks can drift.
const fs=require('node:fs'),assert=require('node:assert/strict')
const {makeBoard,circuitPlan}=require('../realtime/compile')
const board=require('../KDD3786.json'),solve=require('../transient')
const mod=new WebAssembly.Module(fs.readFileSync(__dirname+'/../realtime/mna.wasm'))
const alt=process.argv.includes('--supply-b'),stem=alt?'bjt-supply':'bjt-probes'
const config=require('../spice/'+stem+'.json')
const transport=process.argv.includes('--transport')
if(transport)config.transportIS='gate'
const local=process.argv.includes('--local')
if(local)config.localNewton=true
const read=f=>fs.readFileSync(__dirname+'/../spice/'+stem+'.'+f,'utf8')
const log=read('log')
assert(/ngspice-41 done/.test(log)&&!/aborted|timestep too small|^Error:/im.test(log))
const lines=read('dat').trim().split(/\r?\n/)
const header=lines.shift().trim().toLowerCase().split(/\s+/)
assert.deepEqual(header,['time',alt?'v(v9)':'v(v8)','@q91[ic]','v(mb)','@q91[ib]','v(me)','@q91[ie]','v(mo)','@q92[ic]','v(mg)','@q92[ib]','ground_ref','@q92[ie]','left_diff','right_diff'])
assert.equal(lines.length,config.ms*500+1)
const refs=['Q91','Q92']
function metrics(rows){
 const result={}
 for(const [i,id] of refs.entries()){
  let vb=0,ve=0,ic=0,ii=0,ib=0,sum=0,peakIC_A=0
  for(const r of rows){
   const k=6*i
   peakIC_A=Math.max(peakIC_A,Math.abs(r[k+1]))
   vb+=r[k+2];ve+=r[k+4];ic+=r[k+1];ii+=r[k+1]**2;ib+=r[k+3]
   sum=Math.max(sum,Math.abs(r[k+1]+r[k+3]+r[k+5]))
  }
  const n=rows.length
  result[id]={peakIC_A,meanVB_V:vb/n,meanVE_V:ve/n,meanIC_A:ic/n,rmsIC_A:Math.sqrt(ii/n),meanIB_A:ib/n,maxTerminalSum_A:sum}
  assert(Object.values(result[id]).every(Number.isFinite))
 }
 for(const [i,id] of ['left','right'].entries()){
  const mean_V=rows.reduce((s,r)=>s+r[12+i],0)/rows.length
  let sum=0,peakAC_V=0
  for(const r of rows){
   const ac=r[12+i]-mean_V
   sum+=ac*ac
   peakAC_V=Math.max(peakAC_V,Math.abs(ac))
  }
  result[id]={mean_V,peakAC_V,rmsAC_V:Math.sqrt(sum/rows.length)}
  assert(Object.values(result[id]).every(Number.isFinite)&&peakAC_V>0)
 }
 return result
}
const ng=metrics(lines.slice(501).map((s,i)=>{
 const [t,...row]=s.trim().split(/\s+/).map(Number)
 assert(Math.abs(t-(i+501)*2e-6)<1e-10)
 return row
}))
const results=[]
for(const rate of [48000,192000,384000,768000]){
 const [W1,W2,W3,W4,W5]=config.knobs
 const plan=circuitPlan(board,{...config,W1,W2,W3,W4,W5,rate},solve),m=makeBoard(mod,plan)
 assert.equal(plan.setup[1]*plan.setup[8],768000)
 assert(m.render(rate/1000));m.press(config.key)
 const rows=[]
 for(let i=0;i<(config.ms-1)*rate/1000;i++){
  const ptr=m.render(1)
  assert(ptr)
  const row=[]
  for(const ref of refs){
   const {fast,junction,slot}=plan.transistors[ref]
   for(let k=0;k<6;k++)row.push(m.transistorProbe(fast,junction,slot,k>>1,k%2))
  }
  row.push(...new Float64Array(m.memory.buffer,ptr,2))
  rows.push(row)
 }
 const wasm=metrics(rows),errors={}
 for(const ref of refs){
  const a=wasm[ref],b=ng[ref]
  errors[ref]={meanVB_mV:1000*(a.meanVB_V-b.meanVB_V),meanIC_pct:100*(a.meanIC_A/b.meanIC_A-1),rmsIC_pct:100*(a.rmsIC_A/b.rmsIC_A-1)}
  errors[ref].peakIC_pct=100*(a.peakIC_A/b.peakIC_A-1)
  assert(a.maxTerminalSum_A<1e-12)
 }
 for(const id of ['left','right']){
  const a=wasm[id],b=ng[id]
  errors[id]={mean_mV:1000*(a.mean_V-b.mean_V),rmsAC_pct:100*(a.rmsAC_V/b.rmsAC_V-1),peakAC_pct:100*(a.peakAC_V/b.peakAC_V-1)}
 }
 // Subsample one fixed trajectory. Last phase coincides with 48 kHz frame ends.
 const stride=rate/48000
 const phases48=Array.from({length:stride},(_,phase)=>{
  const samples=rows.filter((_,i)=>i%stride===phase)
  assert.equal(samples.length,(config.ms-1)*48)
  return metrics(samples)
 })
 for(const ref of refs)assert.equal(Math.max(...phases48.map(s=>s[ref].peakIC_A)),wasm[ref].peakIC_A)
 const sampling={}
 for(const ref of refs){
  const peaks=phases48.map(s=>s[ref].peakIC_A)
  sampling[ref]={min_A:Math.min(...peaks),max_A:Math.max(...peaks),aligned_A:peaks.at(-1),
   alignedLoss_pct:100*(1-peaks.at(-1)/wasm[ref].peakIC_A)}
 }
 results.push({rate,wasm,errors,sampling,phases48})
 console.log(rate,errors)
}
fs.writeFileSync(__dirname+'/'+(alt?'bjt-supply':'bjt-compare')+(transport?'-transport':'')+(local?'-local':'')+'.json',JSON.stringify({config,ng,results},null,2))
