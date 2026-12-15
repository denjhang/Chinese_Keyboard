// Probe the actual Ebers-Moll junction stamps against ngspice DC curves.
const fs=require('node:fs'),assert=require('node:assert/strict')
const board=require('../KDD3786.json'),solver=require('../transient')
const ids=['Q91','Q92'],base=__dirname+'/../spice/transport'
const deck=['Gate DC characterization','Vb b 0 0','Vc c 0 0']
for(const id of ids){
 const {Is,BF,BR,Cbe,Cbc}=board.parts[id].params
 deck.push(id+' c b 0 m'+id,
  '.model m'+id+' npn(is='+Is+' bf='+BF+' br='+BR+' cje='+Cbe+' cjc='+Cbc+')')
}
deck.push('.control','set wr_singlescale','set numdgt=14',
 'save all @q91[ic] @q91[ib] @q92[ic] @q92[ib]',
 'dc Vc 0 0.8 0.01 Vb 0.55 0.75 0.01',
 'wrdata transport.dat v(b) @q91[ic] @q91[ib] @q92[ic] @q92[ib]',
 'quit','.endc','.end','')
const source=deck.join('\n')
if(process.argv.includes('--deck')){
 fs.writeFileSync(base+'.cir',source)
 process.exit()
}
assert.equal(fs.readFileSync(base+'.cir','utf8').replaceAll('\r',''),source)
const log=fs.readFileSync(base+'.log','utf8')
assert(/ngspice-41 done/.test(log)&&!/aborted|^Error:/im.test(log))
const rows=fs.readFileSync(base+'.dat','utf8').trim().split(/\r?\n/).map(s=>s.trim().split(/\s+/).map(Number))
assert.equal(rows.length,81*21)
const report={}
for(const transportIS of [false,'gate']){
 const {junctions}=solver(board,{compile:true,transportIS})
 for(const [i,id] of ids.entries()){
  const j=junctions.findIndex(x=>x[8]===id)
  assert(j>=0)
  const [f,r]=junctions.slice(j,j+2)
  const stats=report[id+'-'+transportIS]={}
  for(const [region,accept] of [['saturation',(c,b)=>c<=.051],['forward',(c,b)=>c>b]]){
   let sum=[0,0],ref=[0,0],n=0
   for(const [c,b,...currents] of rows){
    if(!accept(c,b))continue
    const be=f[2]*Math.expm1(b/f[3]),bc=r[2]*Math.expm1((b-c)/r[3])
    const pred=[be*f[6]-bc,be*(1-f[6])+bc*(1-r[6])]
    for(let k=0;k<2;k++){
     const x=currents[2*i+k]
     sum[k]+=(pred[k]-x)**2
     ref[k]+=x*x
    }
    n++
   }
   stats[region]={n,relativeL2_pct:sum.map((s,k)=>100*Math.sqrt(s/ref[k]))}
  }
  console.log(id,transportIS,stats)
 }
}
for(const id of ids)for(const k of [0,1]){
 const e=report[id+'-gate'].saturation.relativeL2_pct[k]
 assert(e<.002 && e<report[id+'-false'].saturation.relativeL2_pct[k])
 assert(report[id+'-gate'].forward.relativeL2_pct[k]<.002)
}
fs.writeFileSync(__dirname+'/transport.json',JSON.stringify(report,null,2))
