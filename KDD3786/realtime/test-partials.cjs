const fs=require('node:fs'),assert=require('node:assert/strict'),vm=require('node:vm')
const e={partialMode:{value:'resistor'},partialChannel:{value:'L'},partialTable:{}}
const d=require('../analysis/rail-harmonics.json')
const js=['../analysis/rail-harmonics-data.js','rail-harmonics.js'].map(f=>fs.readFileSync(__dirname+'/'+f,'utf8')).join('\n')
vm.runInNewContext(js,{document:{getElementById:k=>e[k]}})
assert.equal(Object.keys(d.rows).length,8)
for(const mode of ['resistor','volts','air'])for(const c of ['L','R','mix']){
 e.partialMode.value=mode
 const group=mode==='resistor'?d.rows:d.air
 e.partialChannel.value=c
 e.partialChannel.onchange()
 const s=e.partialTable.innerHTML
 assert.equal((s.match(/<td /g)||[]).length,mode==='resistor'?54:42)
 assert(!/NaN|undefined|Infinity/.test(s))
 for(const r of [d.mic,...Object.values(group)]){
  const x=r[c+(mode==='volts'&&r!==d.mic?'_volts':'')]
  assert.equal(x.notes.length,6)
  assert(x.lock>=0&&x.lock<=1)
  assert(s.includes('>'+x.H8_H4_dB.toFixed(2)+'</td>'))
 }
}
console.log('PASS six notes and three channels, eight circuit conditions and reference')
