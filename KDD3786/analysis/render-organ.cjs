const fs=require('fs'),solve=require('../transient'),speaker=require('../speaker'),data=require('../KDD3786.json')
const options={key:21,ms:1200,rate:48000,tone:0,style:5,mode:1,W1:85,W2:85,W3:45,W4:0,W5:50}
const a=solve(data,options),track=speaker(a,data)
const nodes=['TEMPO','VIB','S0','S1','RESET','BEATP','TRIG','CG','CG2','CE','HC','CHBUS','F1','DIV','V9','LSP','RSP']
const ix=nodes.map(n=>a.names.indexOf(n))
const traces=Float32Array.from(a.samples.flatMap(row=>ix.map(i=>row[i])))
fs.writeFileSync('analysis/organ-circuit.bin',Buffer.from(traces.buffer))
fs.writeFileSync('analysis/organ-circuit.wav',Buffer.from(track.wav))
let report={options,nodes,peak:track.peak,scale:track.scale,edges:a.edges,hz:a.edges*1000/options.ms/16,residual:a.peak,localResidual:a.localPeak}
fs.writeFileSync('analysis/organ-circuit.json',JSON.stringify(report,null,2))
console.log(report)
