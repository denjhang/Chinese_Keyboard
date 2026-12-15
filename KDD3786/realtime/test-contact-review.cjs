const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict')
const load=f=>fs.readFileSync(__dirname+'/'+f,'utf8')
const box={},players=Array.from({length:6},()=>({
 paused:true,events:{},addEventListener(k,f){this.events[k]=f},
 play(){this.paused=false;this.events.play();return Promise.resolve()},
 pause(){if(!this.paused){this.paused=true;this.events.pause()}}
}))
let tick
const ctx={document:{querySelectorAll:()=>players,getElementById:()=>box},
 requestAnimationFrame:f=>{tick=f;return 1},cancelAnimationFrame:()=>{tick=null}}
vm.runInNewContext(load('../analysis/contact-data.js')+load('contact-review.js'),ctx)
const metrics=require('../analysis/contact-metrics.json')
;(async()=>{
 const buttons=[...box.innerHTML.matchAll(/data-row="(\d)" data-track="(\d)"/g)]
 assert.equal(buttons.length,36)
 for(const [,row,track] of buttons){
  const [a,b]=metrics.reference.mono.held[row].ms
  const p=players[track]
  await players[(+track+1)%6].play()
  box.onclick({target:{closest:()=>({dataset:{row,track}})}})
  await Promise.resolve()
  assert.equal(p.currentTime,a/1000)
  assert.deepEqual(players.filter(q=>!q.paused),[p])
  p.currentTime=(b-1)/1000;tick();assert(!p.paused)
  p.currentTime=b/1000;tick();assert(p.paused)
 }
 console.log('PASS: 36 contact windows, track isolation and playback bounds')
})().catch(err=>{console.error(err);process.exitCode=1})
