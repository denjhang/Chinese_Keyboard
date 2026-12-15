const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict')
const e={causalNode:{value:'L'},causalTable:{},causalText:{}}
const data=require('../analysis/causal.json')
vm.runInNewContext(['../analysis/causal-data.js','causal.js'].map(n=>fs.readFileSync(__dirname+'/'+n,'utf8')).join('\n'),{document:{getElementById:id=>e[id]}})
for(const n of ['L','R','mix','PLUCK','MO']){
 e.causalNode.value=n
 e.causalNode.onchange()
 const html=e.causalTable.innerHTML
 assert.equal((html.match(/<td /g)||[]).length,35)
 for(const r of Object.values(data.runs))assert(html.includes('>'+r[n].depth_dB.toFixed(3)+'</td>'))
 assert(!/NaN|Infinity|undefined/.test(html))
}
assert(e.causalText.textContent.includes(data.recording.mix.depth_dB.toFixed(2)))
console.log('PASS five observation points')
e.pathsNode={value:'L'}
e.pathsTable={}
const study=require('../analysis/paths-report.json')
vm.runInNewContext(['../analysis/paths-data.js','paths-review.js'].map(n=>fs.readFileSync(__dirname+'/'+n,'utf8')).join('\n'),{document:{getElementById:id=>e[id]}})
for(const n of ['L','LINPUT','MO','MIXAC','Vbe','LOUT','gain','R']){
 e.pathsNode.value=n
 e.pathsNode.onchange()
 const html=e.pathsTable.innerHTML
 assert.equal((html.match(/<td /g)||[]).length,63)
 for(const r of Object.values(study.runs))assert(html.includes('>'+r[n].CLK3.amplitude_dB.toFixed(3)+'</td>'))
 assert(!/NaN|Infinity|undefined/.test(html))
}
console.log('PASS nine interventions, eight observation points')
