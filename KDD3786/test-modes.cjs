const assert=require('node:assert/strict'),solve=require('./transient'),data=require('./KDD3786.json')
const signals=new Set()
for(let style=0;style<6;style++){
 // Low sample rate for logic timing only. Do not render this diagnostic as audio.
 const a=solve(data,{key:0,rate:4000,style,mode:1,W3:100,ms:660})
 const edge=n=>{const k=a.names.indexOf(n);return a.samples.filter((x,j)=>j&&x[k]>4&&a.samples[j-1][k]<=4).length}
 const expected=[8,8,4,4,3,2][style]
 const counts=[edge('TEMPO'),edge('RESET'),edge('S0')]
 assert(counts[1]>=1&&counts[1]===counts[2])
 assert(Math.abs((counts[0]+1)-counts[1]*expected)<expected)
 const high=n=>Math.max(...a.samples.map(x=>x[a.names.indexOf(n)]))
 assert(high('BEATP')>3&&high('CG2')>.5)
 const b=solve(data,{key:21,tone:style,style,mode:0,W1:85,ms:14})
 const right=b.samples.map(x=>x[b.names.indexOf('V9')]-x[b.names.indexOf('RSP')])
 assert(Math.max(...right)-Math.min(...right)>.01)
 signals.add(right.slice(-128).map(x=>x.toFixed(3)).join())
 console.log(style,counts,b.edges)
}
assert.equal(signals.size,6)
