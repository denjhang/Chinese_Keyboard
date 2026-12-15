const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict')
const read=f=>fs.readFileSync(__dirname+'/../'+f,'utf8')
const html=read('index.html').split('id="contactReview"')[1].split('</details>')[0]
const files=Array.from(html.matchAll(/<audio[^>]+src="analysis\/(.*?)\.wav"/g),m=>m[1])
const metrics=JSON.parse(read('analysis/contact-metrics.json'))
const box={style:{}}
const players=files.map(()=>({addEventListener(){},pause(){},play(){return Promise.resolve()}}))
const ctx={document:{querySelectorAll:()=>players,getElementById:()=>box},requestAnimationFrame(){},cancelAnimationFrame(){}}
vm.runInNewContext(read('analysis/contact-data.js')+read('realtime/contact-review.js')+';this.tracks=contactData',ctx)
assert.equal(files.length,10)
assert.equal(ctx.tracks.length,files.length)
assert.equal(box.innerHTML.match(/data-track=/g).length,60)
for(const [track,file] of files.entries()){
 const ref=metrics[file.replace(/^contact-/,'')]
 const actual=ctx.tracks[track]
 for(const side of ['left','right'])assert.equal(actual[side]?.median_H4_H1_dB,ref[side]?.median_H4_H1_dB)
 for(const [row,segment] of ref.mono.held.entries()){
  assert.equal(actual.held[row].depth_dB,segment.depth_dB)
  box.onclick({target:{closest:()=>({dataset:{track,row}})}})
  assert.equal(players[track].currentTime,segment.ms[0]/1000)
 }
}
console.log('PASS 10 tracks / 60 windows, channel ratios and playback positions')
