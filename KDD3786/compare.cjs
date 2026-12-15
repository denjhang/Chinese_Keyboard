const fs=require('fs'),assert=require('assert')
const c=new Function(fs.readFileSync('circuit.js','utf8')+';'+fs.readFileSync('engine.js','utf8')+';return circuit')()
let sr=24000,f=161,n=4,N=Math.round(16*sr/14),step=sr*2/7
let events=[]
for(let i=0;i<8;i++){
 let e=c.timing(5,i,1);if(e.chord)events.push({sample:Math.round(step*i),down:e.down})
}
let dry=c.solve(n,sr,N,0,(f/c.pitch(n)-1)*1000)
let {out,env}=c.gated(f,sr,N,events)
assert(out.every(Number.isFinite)&&Math.max(...out)>.1)
assert(env[Math.floor(step*.9)]<env[80])
console.log('Envelope peak, end of first step',Math.max(...env),env[Math.floor(step*.99)])
let mixed=out.map((y,i)=>.34*.68*y+.26*.34*.65*dry[i])
for(let [id,d] of Object.entries({dry,mixed}))fs.writeFileSync('analysis/'+id+'.bin',Buffer.from(d.buffer))
