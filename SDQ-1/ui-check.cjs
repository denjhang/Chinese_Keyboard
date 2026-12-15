// Run with Playwright on NODE_PATH and a Chromium headless executable in EXE.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs')
process.chdir(__dirname)
;(async()=>{
 const b=await chromium.launch({executablePath:process.env.EXE||undefined,headless:true,args:['--enable-unsafe-swiftshader']})
 try{
 const p=await b.newPage({viewport:{width:1190,height:920}})
 const errors=[],checks=[]
 p.on('pageerror',e=>{errors.push(String(e));console.error(e)})
 p.on('dialog',async d=>{errors.push(d.message());await d.dismiss()})
 p.on('console',m=>{if(m.text().includes('playback fallback'))errors.push(m.text())})
 p.setDefaultTimeout(15000)
 await p.goto(require('url').pathToFileURL(__dirname+'/index.html').href)
 const click=s=>p.click(s)
 const tab=i=>click('nav button:nth-child('+i+')')
 async function audible(on){
   await p.waitForFunction(on=>on?Math.max(...data)>.001:Math.max(...data)<.00005,on)
 }
 await p.keyboard.down('a');await audible(true)
 await p.keyboard.down('s');assert.equal(await p.evaluate(()=>keys.findIndex(k=>k.classList.contains('down'))),2)
 await p.keyboard.up('s');await p.keyboard.up('a');await audible(false)
 await click('#hold');await click('#bed button');await audible(true)
 await click('#hold');await audible(false)
 await click('#power');await p.keyboard.down('a');await p.waitForTimeout(150);await audible(false)
 await p.keyboard.up('a');await click('#power')
 checks.push('keyboard, pointer, priority, latch, release, power')
 for(const mode of ['spice','wasm']){
   await p.selectOption('#backend',mode)
   await tab(2)
   await click('#compare');await audible(true)
   const n=await p.evaluate(async()=>{
     let count=0
     for(let t=0;t<2;t++){
       for(let i=0;i<29;i++){
         $('probe').value=i;$('probe').dispatchEvent(new Event('change'))
         await new Promise(r=>setTimeout(r,85))
         meter.getFloatTimeDomainData(data)
         if(Math.max(...data)<.001||!keys[i].classList.contains('down'))throw Error('no signal '+i)
         ++count
       }
       $('switch').click()
     }
     return count
   })
   assert.equal(n,58)
   checks.push(mode+': 58 live key/tap checks')
   await p.selectOption('#probe','5')
   if(mode==='wasm'){
     await click('#cut');await audible(false)
     await click('#reset');await audible(true)
     const before=await p.innerText('#results')
     await p.fill('#c3','12')
     const after=await p.innerText('#results')
     assert.notEqual(before,after)
     assert.ok(parseFloat(after.match(/([\d.]+) Hz/)[1])<260)
     await click('#reset')
     checks.push('cut, restore, capacitance and pitch')
   }
   for(const format of ['ngspice','LTspice']){
     await p.selectOption('#format',format)
     const [dl]=await Promise.all([p.waitForEvent('download'),click('#exportNet')])
     const deck=fs.readFileSync(await dl.path(),'utf8')
     assert.equal(deck,fs.readFileSync(format==='ngspice'?'SDQ-1.cir':'SDQ-1-LTspice.cir','utf8'))
   }
   checks.push(mode+': both exported decks match input files')
   await p.keyboard.press('Space');await p.evaluate(()=>silence());await audible(false)
 }
 await tab(3)
 assert(await p.evaluate(()=>document.querySelector('video').readyState>0))
 await tab(4);await p.waitForSelector('#viewport canvas')
 await p.evaluate(()=>{ $('spread').value=100;$('spread').oninput() })
 const canvas=p.locator('#viewport canvas'),box=await canvas.boundingBox()
 const frame=await canvas.screenshot()
 assert(frame.length>5000)
 await p.mouse.move(box.x+200,box.y+200)
 await p.mouse.down();await p.mouse.move(box.x+280,box.y+250,{steps:3});await p.mouse.up()
 await p.mouse.wheel(0,-100)
 assert(!frame.equals(await canvas.screenshot()))
 await click('#home3d')
 const position=await p.evaluate(()=>studio.project('BG5'))
 await canvas.click({position})
 const picks=[await p.innerText('#inspect')]
 assert(picks[0].includes('BG5'),picks[0])
 await click('#link3d')
 assert(await p.locator('#stages').isVisible())
 checks.push('video metadata, WebGL scene, separation, rotation, zoom and selection: '+picks[0])
 await p.setViewportSize({width:390,height:844});await tab(1)
 assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2))
 checks.push('390px layout')
 assert.deepEqual(errors,[])
 fs.writeFileSync('ui-report.json',JSON.stringify({checks,errors},null,2))
 console.log(checks)
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})


