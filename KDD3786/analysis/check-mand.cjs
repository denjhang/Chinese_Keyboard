const fs=require('node:fs'),assert=require('node:assert/strict')
const {circuitPlan,makeBoard}=require('../realtime/compile')
const data=require('../KDD3786.json'),solver=require('../transient')
const p=data.parts.C91
p.params.F=p.variants[1].F
const mod=new WebAssembly.Module(fs.readFileSync(__dirname+'/../realtime/mna.wasm'))
const opts={tone:0,style:5,mode:1,W1:0,W2:0,W3:45,W4:85,W5:50}
const raw=fs.readFileSync(__dirname+'/../spice/mand_B.dat','utf8').trim().split(/\r?\n/)
const header=raw.shift().trim().split(/\s+/)
assert(header[11].includes('lsp')&&header[12].includes('rsp'),header)
const sp=raw.map(row=>row.trim().split(/\s+/).map(Number)).filter(r=>r[0]>=.001&&r[0]<.035)
assert.equal(sp.length,17000)
const rms=x=>Math.sqrt(x.reduce((s,v)=>s+v*v,0)/x.length)
const results=[]
for(const rate of [48000,96000,192000,384000]){
const plan=circuitPlan(data,{...opts,rate},solver)
assert.equal(plan.setup[1],rate)
const m=makeBoard(mod,plan)
const n=rate/1000
assert(m.render(n));m.press(21)
const wav=new Float64Array(n*68)
for(let ms=0;ms<34;ms++){
 const addr=m.render(n)
 assert(addr)
 wav.set(new Float64Array(m.memory.buffer,addr,n*2),ms*n*2)
}
const result={rate,edges:m.edges(),spiceEdges:sp.filter((r,i)=>i&&r[1]>4.5&&sp[i-1][1]<=4.5).length}
for(const [i,k] of ['left','right'].entries()){
 const spice=rms(sp.map(r=>r[11+i])),wasm=rms(wav.filter((v,j)=>j%2===i))
 assert(spice>0&&wasm>0)
 result[k]={spice,wasm,dB:20*Math.log10(wasm/spice)}
}
results.push(result)
console.log(rate,result.edges,result.spiceEdges,result.left.dB,result.right.dB)
assert.equal(result.edges,result.spiceEdges)
assert(Math.abs(result.left.dB)<.2&&Math.abs(result.right.dB)<.1,'W4 onset RMS regression')
}
fs.writeFileSync(__dirname+'/mand-check.json',JSON.stringify({opts,C91_F:p.params.F,results},null,2))
