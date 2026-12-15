const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm')
const read=p=>fs.readFileSync(__dirname+'/'+p,'utf8')
const els={photoSide:{value:'mix'}}
vm.runInNewContext(read('../analysis/photo-response.js')+read('../analysis/stereo-loss.js')+read('photo-review.js'),{document:{getElementById:id=>els[id]??={}}})
const gate=require('../analysis/gate-depth.json').metrics
const results=require('../analysis/photo-response.json')
for(const [k,name] of [['contact-reference','reference'],['contact-mix_photo','mix']]){
 const d=results[k].mix
 assert(Math.abs(d.median.depth645_dB-gate[name].median_dB)<.01)
 assert.equal(d.mod_Hz,gate[name].mod_peak_Hz)
}
let n=0
for(const load of Object.keys(results).slice(1))for(const side of ['mix','L','R'])for(let h=-1;h<6;h++){
 els.photoLoad.value=load;els.photoSide.value=side;els.photoHold.value=h
 els.photoHold.onchange()
 assert.equal(els.photoGraph.innerHTML.match(/<rect /g).length,24)
 assert.equal(els.photoRows.innerHTML.match(/<tr /g).length,10)
 assert.equal(els.photoLoss.innerHTML.match(/<tr>/g).length,6)
 assert(!/NaN|undefined|Infinity/.test(els.photoLoss.innerHTML))
 assert(!/NaN|undefined|Infinity/.test(els.photoGraph.innerHTML+els.photoRows.innerHTML+els.photoSummary.textContent))
 n++
}
console.log('PASS',n,'Organ profiles')
