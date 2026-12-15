const fs=require('node:fs'),assert=require('node:assert/strict'),vm=require('node:vm')
const e={railCase:{value:'base'},railReference:{checked:false},railMetrics:{},railPlot:{},railStatus:{}}
const ctx={document:{getElementById:id=>e[id]}}
vm.runInNewContext(['../analysis/rail-data.js','rail-review.js'].map(f=>fs.readFileSync(__dirname+'/'+f,'utf8')).join('\n')+';this.rows=railStudy',ctx)
assert.equal(Object.keys(ctx.rows).length,9)
for(const [tag,row] of Object.entries(ctx.rows)){
 e.railCase.value=tag
 for(const checked of [false,true]){
  e.railReference.checked=checked
  e.railCase.onchange()
  assert.equal(e.railReference.disabled,!row.ngspice)
  const d=checked&&row.ngspice||row.wasm
  assert(e.railMetrics.innerHTML.includes(d.L_rms_V.toFixed(3)))
  assert.equal((e.railPlot.innerHTML.match(/stroke-width/g)||[]).length,4)
  assert(e.railPlot.innerHTML.includes('M52.0 '+(136-d.trace_mV.out[0]*.012).toFixed(1)))
  assert(!/NaN|undefined|Infinity/.test(e.railMetrics.innerHTML+e.railPlot.innerHTML))
 }
}
console.log('Nine output stage comparisons verified')
