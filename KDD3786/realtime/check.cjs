const fs=require('fs'),assert=require('assert/strict'),path=require('path')
const parts=require('../KDD3786.json').parts
const wasm=new WebAssembly.Module(fs.readFileSync(path.join(__dirname,'ports.wasm')))
const {init,tick,current}=new WebAssembly.Instance(wasm).exports
for(let ch=0;ch<2;ch++){
 const side=ch?'R':'L',rate=48000
 const {F,ESR}=parts['C'+side+'3'].params,rs=parts[ch?'SP1':'SP2'].params.ohm,rf=parts['R'+side+'4'].params.ohm
 const r=rs*rf/(rs+rf),tau=(r+ESR)*F
 init(ch,rate,F,ESR,rs,rf,5)
 assert(Math.abs(tick(ch,9,9,4))<1e-12)
 let err=0
 for(let j=0;j<2048;j++){
  const out=tick(ch,9,9,3)
  assert(Math.abs(out-r*current(ch))<1e-12)
  const analytic=r/(r+ESR)*Math.exp(-(j+.5)/(rate*tau))
  err=Math.max(err,Math.abs(analytic-out))
 }
 assert(err<.0002)
 console.log(side,'max error (V)',err)
}
