const solve=require('../transient'),data=require('../KDD3786.json'),fs=require('fs')
let runs=[]
for(const [rate,substeps] of [[48000,8],[48000,16],[48000,32],[96000,16]]){
 const a=solve(data,{rate,substeps,ms:80,key:21,tone:0,style:5,mode:1,W1:85,W2:85,W3:45,W4:0,W5:50})
 const rms=s=>{const p=a.names.indexOf('V9'),q=a.names.indexOf(s);return Math.sqrt(a.samples.reduce((v,x)=>v+(x[p]-x[q])**2,0)/a.samples.length)}
 const report={rate,substeps,edges:a.edges,f1:a.edges/.08/16,left:rms('LSP'),right:rms('RSP'),peak:a.peak,fastPeak:a.localPeak}
 runs.push(report);console.log(report)
}
fs.writeFileSync('analysis/step-study.json',JSON.stringify(runs,null,2))
