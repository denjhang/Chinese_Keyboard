const assert=require('node:assert/strict'),fs=require('node:fs')
const solve=require('./transient'),audio=require('./speaker'),data=require('./KDD3786.json')
function run(ms,key,rate=48000){
 const a=solve(data,{key,ms,mode:1,W1:65,W2:68,W4:0,W3:37,rate})
 const s=audio(a,data),v=new DataView(s.wav)
 assert.equal(v.getUint32(24,true),rate)
 assert.equal(v.getUint16(22,true),2)
 const get=(i,n)=>a.samples[i][a.names.indexOf(n)]
 for(const [c,n] of ['LSP','RSP'].entries())for(let i=0;i<a.samples.length;i++){
 const value=get(i,'V9')-get(i,n)
 assert(Math.abs(value-s.scale*v.getInt16(44+i*4+c*2,true)/32767)<s.scale/32767)
 }
 const edges=n=>a.samples.reduce((k,row,i)=>k+(i>0&&get(i,n)>4.5&&get(i-1,n)<=4.5?1:0),0)
 const counts=['CLK1','F1','VIB','TEMPO'].map(edges)
 console.log({ms,key,rate,counts,peak:s.peak,residual:a.peak})
 assert(a.peak<1e-8)
 if(key)assert(counts[1]>0)
 else assert(counts[0]===0&&counts[2]>0&&counts[3]>0)
 return s
}
run(400,0)
const raw=run(35,16)
fs.writeFileSync('analysis/SK16-direct.wav',Buffer.from(raw.wav))
const hi=run(6,16,96000)
data.parts.R22.params.ohm*=2
const changed=run(6,16,96000)
assert(changed.channels[1].some((x,i)=>Math.abs(x-hi.channels[1][i])>.001))
console.log('PASS: free oscillation, stereo PCM, R22 sensitivity')
