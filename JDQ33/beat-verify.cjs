const fs=require('fs'),assert=require('node:assert/strict')
require('./beats')
const {clip33,pattern33}=require('./transport')
const csv=name=>fs.readFileSync(name+'.csv','utf8').trim().split(/\r?\n/).slice(1).map(l=>l.split(',').map(Number))
const checks=[]
for(const [m,b,ng,width,lt,widthLT] of csv('meter')){
 const truth=JSON.parse(fs.readFileSync('rhythm/'+m+'-'+b+'-ng.json'))
 for(const mode of [0,1]){
   let seq=''
   for(let i=0;i<truth.length;i++){
     const [t,gate]=truth[i]
     const event=pattern33(i,m,mode)
     assert.equal(event.strong,gate==='heavy')
     assert.equal(event.kind,mode+(gate==='weak'?1:0))
     assert.equal(pattern33(i,m,mode,true).kind,0)
     seq+=String(event.kind)
   }
   checks.push([m,b,mode,seq,ng,lt,100*Math.abs(ng/lt-1),100*Math.abs(width/widthLT-1),100*Math.abs(b/ng-1)])
 }
}
const channels=csv('bursts')
let playbackRmsPct=0
for(const [v,k,hz,r] of channels){
 const y=clip33(v,k-1)
 assert.equal(y.length,6720)
 const mean=y.reduce((s,x)=>s+x,0)/y.length
 const rms=Math.sqrt(y.reduce((s,x)=>s+(x-mean)**2,0)/y.length)
 playbackRmsPct=Math.max(playbackRmsPct,100*Math.abs(rms/r-1))
}
const peak=i=>Math.max(...checks.map(a=>a[i]))
const report={patterns:checks.length,clips:channels.length,bpmSolverPct:peak(6),pulseWidthPct:peak(7),timingPct:peak(8),playbackRmsPct}
console.log(report)
assert(checks.length===18&&channels.length===65&&peak(6)<1&&peak(7)<10&&peak(8)<1&&playbackRmsPct<5)
fs.writeFileSync('beat-report.json',JSON.stringify(report,null,2))
fs.writeFileSync('pattern-check.csv','meter,bpm,mode,eventCodes,ngBpm,ltBpm,bpmDiffPct,widthDiffPct,realtimeDiffPct\n'+checks.map(a=>a.join(',')).join('\n')+'\n')
