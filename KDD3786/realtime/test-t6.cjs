const fs=require('node:fs'),assert=require('node:assert/strict'),vm=require('node:vm')
const e={t6Case:{value:'base'},t6Table:{},t6Note:{}}
const data=require('../analysis/t6.json')
vm.runInNewContext(['../analysis/t6-data.js','t6.js'].map(n=>fs.readFileSync(__dirname+'/'+n,'utf8')).join('\n'),{document:{getElementById:id=>e[id]}})
assert.equal(Object.keys(data.rows).length,5)
for(const [key,row] of Object.entries(data.rows)){
 e.t6Case.value=key
 e.t6Case.onchange()
 const s=e.t6Table.innerHTML
 assert.equal((s.match(/<td /g)||[]).length,60)
 assert(!/NaN|undefined|Infinity/.test(s))
 assert(s.includes('>'+row.MO.H8_H4_dB.toFixed(2)+'</td>'))
 assert(e.t6Note.textContent.includes((row.kcl_peak_A*1e9).toFixed(3)))
}
const parts=require('../KDD3786.json').parts
for(let k=22;k<=31;k++){
 const p=parts['R'+k]
 assert.equal(p.silkEvidence.mark,'4R'+(k-21))
 assert.equal(p.silkEvidence.value,p.value)
}
console.log('PASS K4 silk, five interventions and 15 observations')
