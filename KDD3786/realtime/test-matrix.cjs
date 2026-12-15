const fs=require('node:fs'),assert=require('node:assert/strict')
const {opt,frames,groups}=require('./key-matrix.json')
assert.equal(opt.rate,9600)
assert(opt.localNewton&&opt.feedback2A&&opt.candidate2A)
assert.equal(frames,240)
assert.equal(groups.length,72)
let fallback=[],tail=[],ties=[],rows=[],overruns=0
for(const [i,g] of groups.entries()){
 const {style,mode,tone,keys,residual}=g
 assert.equal(style*12+mode*6+tone,i)
 assert(residual>=0&&residual<=1e-8)
 assert.equal(keys.length,38)
 let clocks=0,triggers=0
 for(const [j,k] of keys.entries()){
  assert.equal(k.key,(j+1)%38)
  assert(k.rms.length===2&&k.rms.every(x=>x>0&&Number.isFinite(x)))
  assert(k.ticks.length===2&&k.ticks.every(x=>x>=0&&Number.isFinite(x)))
  assert(k.iters>0)
  if(k.key){
   assert(k.edges>0)
   if(j&&k.edges>=keys[j-1].edges)ties.push([i,k.key,k.edges])
   if(!k.reduced)fallback.push([i,k.key])
  }else if(k.edges)tail.push([i,k.edges])
  clocks+=k.clocks;triggers+=k.triggers
  overruns+=k.ticks.filter(t=>t>25).length
 }
 assert(clocks>0&&triggers>0)
 rows.push(keys.map(k=>[k.edges,...k.rms,k.triggers,k.clocks,k.iters,...k.ticks,k.reduced]))
}
console.log({fallback,tail,ties,overruns})
fs.writeFileSync(__dirname+'/matrix-data.js','const keyMatrix='+JSON.stringify(rows)+';')
const fields={},el=id=>fields[id]??={selectedIndex:0,open:true,addEventListener(e,fn){this[e]=fn}}
const grid=el('matrixKeys')
Object.defineProperty(grid,'innerHTML',{set(html){
 assert(!html.includes('NaN'))
 this.children=Array.from(html.matchAll(/<button /g),()=>({}))
 assert.equal(this.children.length,38)
}})
let pick
const review=require('node:vm').runInNewContext(fs.readFileSync(__dirname+'/matrix-review.js','utf8')+';matrixReview',{keyMatrix:rows})
review(el,(id,n)=>pick=[id,n])
for(const g of groups){
 el('mode').selectedIndex=g.mode
 el('styleSel').selectedIndex=g.style
 el('tone').selectedIndex=g.tone
 el('tone').input()
 for(let metric=0;metric<7;metric++){
  el('matrixMetric').selectedIndex=metric
  el('matrixMetric').onchange()
 }
 for(let j=0;j<38;j++){
  grid.children[j].onclick()
  if(j<37)assert.deepEqual(pick,['SK'+(j+1),'K'+(j+1)])
  assert(el('matrixReadout').textContent.includes(g.keys[j].rms[0].toFixed(4)+' V'))
 }
}
console.log('PASS: 72 switch settings, 2664 key links and 72 releases')
