const {chromium}=require('playwright'),assert=require('node:assert/strict')
;(async()=>{
 const b=await chromium.launch({executablePath:process.env.EXE,args:['--enable-unsafe-swiftshader']})
 try{
 const p=await b.newPage(),errors=[]
 p.on('pageerror',e=>{console.error(e);errors.push(String(e))})
 p.setDefaultTimeout(90000)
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
  const a=new Float32Array(4096)
  for(let i=0;i<2;i++){
   $('source').selectedIndex=i;$('source').onchange()
   for(const b of $('tonesRow').children){
    b.click()
    for(let k=0;k<49;k++){
     down('test',k);mix(a)
     if(!a.every(Number.isFinite)||Math.max(...a)-Math.min(...a)<.001)throw Error('silent '+k)
     count++;up('test')
    }
   }
  }
  $('source').selectedIndex=0;$('source').onchange()
  down('ref',33)
  $('mute').click();mix(a)
  if(a.some(Boolean))throw Error('mute')
  $('mute').click();mix(a)
  if(!a.some(Boolean))throw Error('reconnect')
  $('equal').click()
  if(!$('status').textContent.includes('440.0 Hz'))throw Error('pitch')
  const slider=document.querySelectorAll('#trims input')[4]
  slider.value=40;slider.oninput()
  if($('status').textContent.includes('440.0 Hz')||tune[4]!==40)throw Error('trim')
  $('reset').click();$('equal').click()
  if(tune.some(Boolean))throw Error('reset')
  $('vib').click();mix(a);$('vib').click();up('ref')
  for(const g of banks)down(g[0],g[0])
  down('low',0)
  if(voices.size!==4||voices.has(0))throw Error('priority')
  up(18)
  if(!voices.has(0))throw Error('restore')
  clearKeys()
  const checks=[]
  for(let j=0;j<3;j++){
   $('pattern').selectedIndex=j;$('pattern').onchange()
   $('play').click()
   for(const t of [0,50,100]){
    $('tempo').value=t;$('tempo').oninput()
    const z=new Float32Array(96000)
    mix(z)
    if(!z.every(Number.isFinite)||!z.some(x=>Math.abs(x)>.001))throw Error('rhythm')
    checks.push([j,t,groove.hz])
   }
   $('play').click();mix(a)
   if(a.some(Boolean))throw Error('stop')
  }
  down('test',33);$('play').click();mix(a);$('power').click();mix(a)
  if(voices.size||groove.running||a.some(Boolean))throw Error('power')
  return {count,groups:4,checks}
 })
 for(const id of ['save','lt']){
  const [dl]=await Promise.all([p.waitForEvent('download'),p.click('#'+id)])
  const s=require('fs').readFileSync(await dl.path(),'utf8')
  assert(s.includes('.tran')&&s.includes('Vkey34')&&s.includes('Q44_3'))
  assert.equal(s.includes('threads=1'),id==='lt')
 }
 await p.click('#assembly summary')
 await p.waitForSelector('#scene canvas')
 await p.evaluate(()=>{viewer.set(.1);viewer.reset()})
 const pt=await p.evaluate(()=>viewer.project('47 kΩ · 速度'))
 assert(pt)
 await p.locator('#scene canvas').click({position:pt})
 report.pick=await p.locator('#partName').innerText()
 assert(report.pick.includes('速度'),report.pick)
 await p.setViewportSize({width:390,height:844})
 assert(await p.evaluate(()=>document.documentElement.scrollWidth<=390))
 report.demo=await p.evaluate(()=>new Promise((resolve,reject)=>{
  const a=document.querySelector('audio')
  a.onloadedmetadata=()=>resolve(a.duration)
  a.onerror=()=>reject(Error('missing demo'))
  a.load()
 }))
 assert.equal(report.demo,36)
 assert.equal(report.count,392)
 assert.deepEqual(errors,[])
 require('fs').writeFileSync('ui-report.json',JSON.stringify({...report,errors,width:390},null,2))
 console.log(report)
 }finally{await b.close()}
})()
