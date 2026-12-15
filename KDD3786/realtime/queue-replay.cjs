const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict')
const code=fs.readFileSync(__dirname+'/live.js','utf8').split('function livePanel')[0]
const queue=vm.runInNewContext(code+';liveQueue')
function replay(times,adaptive){
 const schedule=queue()
 let next=0,prior=0,slot,first,total=0,peak=0
 for(const ms of times){
  const now=next+ms/1000
  slot=schedule(now,.025,ms/1000,adaptive)
  assert(slot.start>=prior&&slot.start>=now+.004-1e-10)
  assert(slot.target<=.140&&slot.target>=.045)
  first??=slot.start
  prior=slot.end
  peak=Math.max(peak,slot.end-now)
  total+=slot.end-now
  next=Math.max(now,slot.end-slot.target)
 }
 assert(Math.abs(slot.end-first-times.length*.025-slot.silence)<1e-9)
 return {gaps:slot.gaps,silenceMs:1000*slot.silence,firstMs:1000*first,meanQueueMs:total*1000/times.length,maxQueueMs:peak*1000,slow:slot.slow}
}
const compare=t=>({fixed:replay(t,false),adaptive:replay(t,true)})
// Cross-check the fixed mode against the previous production scheduler.
function legacy(times){
 let now=0,end=0,gaps=0,silence=0
 for(const t of times){
  now+=t/1000
  if(end<now+.004){
   if(end){gaps++;silence+=now+.065-end}
   end=now+.065
  }
  end+=.025
  now+=Math.max(0,end-now-.080)
 }
 return {gaps,silence}
}
function totals(cases){
 return Object.fromEntries(['fixed','adaptive'].map(key=>[key,{
  gaps:cases.reduce((s,r)=>s+r[key].gaps,0),
  silenceMs:cases.reduce((s,r)=>s+r[key].silenceMs,0),
  meanQueueMs:cases.reduce((s,r)=>s+r[key].meanQueueMs,0)/cases.length
 }]))
}
const extra=require('../analysis/gate-charge.json').workerBlocks.map(({rate,target,blocksMs})=>{
 const pair=compare(blocksMs),before=legacy(blocksMs)
 assert.equal(pair.fixed.gaps,before.gaps)
 assert(Math.abs(pair.fixed.silenceMs-before.silence*1000)<1e-6)
 return {rate,target,...pair}
})
const rows=require('../analysis/live-cost.json').rows.map(({rate,localNewton,pulseRefine,blocks})=>({rate,localNewton,pulseRefine,...compare(blocks.times)}))
const scenarios={}
for(const [name,fn] of Object.entries({fast:()=>10,burst:i=>i%16===7?95:14,slow:()=>41,jitter:i=>i%10===4?59:19,recovery:i=>i>=50&&i<70?48:12})){
 scenarios[name]=compare(Array.from({length:160},(_,i)=>fn(i)))
}
for(const [k,r] of Object.entries(scenarios))console.log(k,...Object.values(r).map(x=>[x.gaps,Math.round(x.silenceMs),Math.round(x.meanQueueMs)]))
for(const key of ['fixed','adaptive'])console.log(key,...['gaps','silenceMs','meanQueueMs'].map(field=>rows.reduce((s,r)=>s+r[key][field],0)))
assert(!scenarios.fast.adaptive.gaps&&scenarios.slow.adaptive.slow&&!scenarios.recovery.adaptive.slow)
assert(scenarios.burst.adaptive.gaps<scenarios.burst.fixed.gaps)
assert(!scenarios.jitter.adaptive.gaps)
assert(scenarios.fast.adaptive.meanQueueMs<scenarios.fast.fixed.meanQueueMs)
const summary={liveCost:totals(rows),gateCharge:totals(extra)}
console.log(summary)
fs.writeFileSync(__dirname+'/queue-replay.json',JSON.stringify({rows,extra,scenarios,summary},null,2))
