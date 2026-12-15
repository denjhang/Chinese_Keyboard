const fs=require('fs'),assert=require('node:assert/strict'),{sheets,decode,current,schematic}=require('./bench.js')
process.chdir(__dirname+'/..')
async function check(m){
 const frames=Function(fs.readFileSync(m+'/flow.js','utf8')+';return frames')()
 const ids=new Set(),nodes=new Set(),stages=new Set()
 let residual=0,count=0
 assert.equal(frames.length,m==='JDQ49'?50:55)
 for(const [k,f] of frames.entries()){
  const v=decode(f),ss=sheets(f.s,k)
  const refs=f.s.split('\n').slice(1).filter(x=>x&&!x.startsWith('.')&&!x.startsWith('*')).map(x=>x.split(' ')[0])
  assert.deepEqual(Object.values(ss).flat().map(p=>p.id).sort(),refs.sort())
  for(const [stage,parts] of Object.entries(ss)){
   stages.add(stage)
   const svg=schematic(parts)
   assert(!/undefined|NaN/.test(svg))
   for(const p of parts){
    ids.add(p.id);count++
    for(const n of [...p.nodes,current(p.id)]){
     assert(v[n]?.length===f.n&&v[n].every(Number.isFinite),m+' '+k+' '+n)
     assert(svg.includes('data-pick="'+n+'"'))
     if(n[0]!=='@')nodes.add(n)
    }
   }
  }
  if(k<49)for(let j=0;j<4;j++){
   const a=v['@rload'+j],b=v['@c72_'+j]
   assert(Math.max(...a)>Math.min(...a))
   a.forEach((x,i)=>residual=Math.max(residual,Math.abs(x-b[i])))
  }
 }
 assert(residual<.00015)
 const report={frames:frames.length,stages:[...stages],partsChecked:count,distinctIds:ids.size,nodeNames:nodes.size,maxLoadResidualA:residual}
 console.log(m,report)
 if(process.env.EXE){
  const b=await require('playwright').chromium.launch({executablePath:process.env.EXE,headless:true})
  try{
   const p=await b.newPage(),errors=[]
   p.on('pageerror',e=>errors.push(e.message))
   await p.goto(require('url').pathToFileURL(process.cwd()+'/'+m+'/workbench.html').href)
   await p.waitForSelector('#map svg')
   await p.evaluate(()=>{
    const key=document.getElementById('key'),s=document.getElementById('stage')
    for(let k=0;k<key.length;k++){
     key.selectedIndex=k;key.onchange()
     for(let j=0;j<s.length;j++){s.selectedIndex=j;s.onchange()
      if(!document.querySelector('.amps')||!document.querySelector('.meter'))throw Error('blank')
     }
    }
   })
   await p.selectOption('#key','33')
   await p.selectOption('#stage',{label:'主振荡'})
   await p.click('#pause')
   await p.locator('[data-pick="@c1"] .label').first().click()
   await p.fill('#val','2e-8');await p.click('#apply')
   assert.equal(await p.innerText('#value'),'—')
   await p.click('#reset')
   await p.setViewportSize({width:390,height:844})
   assert(await p.evaluate(()=>document.documentElement.scrollWidth<=390))
   await p.goto('http://127.0.0.1:17862/'+m+'/workbench.html')
   await p.selectOption('#stage',{label:'主振荡'})
   await p.locator('[data-pick="@c1"] .label').first().click()
   await p.fill('#val','2e-8');await p.click('#apply');await p.click('#solve')
   await p.waitForFunction(()=>document.querySelector('#msg').textContent.includes('本次重算'),null,{timeout:120000})
   assert.match(await p.innerText('#detail'),/2e-8/)
   for(const id of ['svg','deck']){
    const [dl]=await Promise.all([p.waitForEvent('download'),p.click('#'+id)])
    const text=fs.readFileSync(await dl.path(),'utf8')
    if(id==='deck')assert(text.includes('C1 c1 b2 2e-8'))
    else assert(await p.evaluate(s=>!new DOMParser().parseFromString(s,'image/svg+xml').querySelector('parsererror'),text))
   }
   await p.click('#reset')
   await p.locator('[data-pick="@r1"] .label').first().click()
   await p.click('#cut');await p.click('#solve')
   await p.waitForFunction(()=>document.querySelector('#msg').textContent.includes('本次重算'),null,{timeout:120000})
   assert.deepEqual(errors,[])
   report.browser='pass'
  }finally{await b.close()}
 }
 fs.writeFileSync(m+'/flow-report.json',JSON.stringify(report,null,2))
}
;(async()=>{for(const m of ['JDQ49','JDQ49A'])await check(m)})()
