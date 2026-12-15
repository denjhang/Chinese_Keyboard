const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict')
const read=f=>fs.readFileSync(__dirname+'/../'+f,'utf8')
const els={gateWindow:{value:0},gateMic:{value:'reference'},gateNode:{value:'mix'},gateGraph:{},gateReadout:{}}
els.ampMetric={selectedIndex:0};els.ampColourTable={}
const ctx={document:{getElementById:id=>els[id]}}
vm.runInNewContext(read('analysis/gate-data.js')+read('analysis/amp-colour-data.js')+read('realtime/gate-review.js')+';this.d=gateTrace',ctx)
const report=JSON.parse(read('analysis/amp-colour.json'))
for(let i=0;i<4;i++){
 els.ampMetric.selectedIndex=i
 els.ampMetric.onchange()
 const html=els.ampColourTable.innerHTML
 assert.equal(html.match(/<tr>/g).length,18)
 assert(!/NaN|undefined|Infinity/.test(html))
 for(const r of report.rows.slice(1)){
  const n=r.presses.filter((p,j)=>Math.abs(p[i]-report.reference[j][i])<Math.abs(report.rows[0].presses[j][i]-report.reference[j][i])).length
  assert(html.includes(r.median[i].toFixed(2)+' ('+n+'/6)'))
 }
}
const result=JSON.parse(read('analysis/gate-depth.json'))
assert(result.audio_error_V<1e-4)
let count=0
for(const [i] of ctx.d.windows.entries())for(const mic of ['reference','micL','micR'])
 for(const node of ['PLUCK','MP','MG','MO','MW','LINPUT','LIN','QL1_VBE','LE','LLO','LB','LHI','LOUT','L','R','mix']){
  els.gateWindow.value=i;els.gateMic.value=mic;els.gateNode.value=node
  els.gateNode.onchange()
  const svg=els.gateGraph.innerHTML
  assert(!/NaN|undefined|Infinity/.test(svg))
  assert(els.gateReadout.textContent.includes('H8')&&!/NaN|undefined|Infinity/.test(els.gateReadout.textContent))
  assert.equal(svg.match(/stroke-width="2"/g).length,3)
  assert(svg.includes('电路 · '+node))
  for(const k of [mic,node])assert(Math.abs(ctx.d.depth[k]-result.metrics[k].median_dB)<.0051)
  count++
 }
assert.equal(count,288)
console.log('PASS',count,'gate comparisons')
