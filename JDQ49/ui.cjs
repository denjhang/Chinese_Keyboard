const {chromium}=require('playwright'),assert=require('node:assert/strict')
;(async()=>{
 const b=await chromium.launch({executablePath:process.env.EXE,args:['--enable-unsafe-swiftshader']})
 try{
 const p=await b.newPage(),errors=[]
 p.on('pageerror',e=>{console.error(e);errors.push(String(e))})
 await p.goto(require('url').pathToFileURL(__dirname+'/index.html').href)
 await p.keyboard.down('a')
 assert.equal(await p.locator('#keys .on').count(),1)
 await p.keyboard.up('a')
 await p.click('#hold')
 await p.locator('#keys button').first().click({position:{x:5,y:168}})
 assert.equal(await p.locator('#keys .on').count(),1)
 await p.click('#hold')
 const report=await p.evaluate(()=>{
  let count=0
  const preview=records.size!==49
  for(let i=0;i<4;i++){
   src.selectedIndex=i;src.onchange()
   for(const b of modes.children){
    b.click()
    for(let k=0;k<49;k++){
     if(i<2&&!records.has(k))continue
     down('test',k)
     const a=new Float32Array(2048)
     mix(a)
     if(!a.every(Number.isFinite)||Math.max(...a)-Math.min(...a)<.005)throw Error('silent '+k)
     count++;up('test')
    }
   }
  }
  src.selectedIndex=0;src.onchange()
  down('ref',33)
  const a=new Float32Array(4096)
  openLoad.click();mix(a)
  if(a.some(Boolean))throw Error('speaker')
  openLoad.click();mix(a)
  if(!a.some(Boolean))throw Error('reconnect')
  const slider=document.querySelectorAll('#trim input')[6]
  slider.value=40;slider.oninput()
  if(!statusLine.textContent.includes('Hz')||tune[6]!==40)throw Error('trim')
  reset.click()
  if(tune.some(Boolean))throw Error('reset')
  vib.click();mix(a);vib.click()
  reference.click();mix(a);reference.click()
  if(!a.every(Number.isFinite))throw Error('modulation')
  up('ref')
  if(preview){src.selectedIndex=2;src.onchange()}
  for(const a of banks)down(a[0],a[0])
  down('low',0)
  if(voices.size!==5||voices.has(0))throw Error('priority')
  up(11)
  if(!voices.has(0))throw Error('restore')
  power.click()
  if(voices.size)throw Error('power')
  return {count,groups:5,preview}
 })
 for(const id of ['save','ltSave']){
  const [dl]=await Promise.all([p.waitForEvent('download'),p.click('#'+id)])
  const s=require('fs').readFileSync(await dl.path(),'utf8')
  assert(s.includes('.tran')&&s.includes('.end'))
  if(!report.preview)assert(s.includes('Q44_3'))
  assert.equal(s.includes('threads=1'),id==='ltSave')
 }
 await p.click('#structure summary')
 await p.waitForSelector('#scene canvas')
 await p.evaluate(()=>{viewer.set(.1);viewer.reset()})
 const pt=await p.evaluate(()=>viewer.project('1W1 · C6'))
 assert(pt)
 await p.locator('#scene canvas').click({position:pt})
 report.pick=await p.locator('#info').innerText()
 console.log(report.pick)
 assert(report.pick.includes('1W1'))
 report.video=await p.evaluate(async()=>{
  const v=document.querySelector('video'),a=[]
  for(const o of film.options){
   v.preload='metadata'
   a.push(await new Promise(resolve=>{
    v.onloadedmetadata=()=>resolve(v.duration)
    v.onerror=()=>resolve('codec unavailable')
    v.src=o.value
   }))
  }
  return a
 })
 await p.setViewportSize({width:390,height:844})
 assert(await p.evaluate(()=>document.documentElement.scrollWidth<=390))
 assert(report.video.every(v=>Number.isFinite(v)&&v>0))
 report.demo=await p.evaluate(()=>new Promise((resolve,reject)=>{
  const a=document.querySelector('audio')
  a.onloadedmetadata=()=>resolve(a.duration)
  a.onerror=()=>reject(Error('missing demo'))
  a.load()
 }))
 assert.equal(report.demo,24)
 if(!report.preview)assert.equal(report.count,784)
 assert.deepEqual(errors,[])
 require('fs').writeFileSync(report.preview?'active/preview.json':'ui-report.json',JSON.stringify({...report,errors,width:390}))
 console.log(report)
 }finally{await b.close()}
})()
