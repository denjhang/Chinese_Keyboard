const {chromium}=require('playwright'),assert=require('assert')
;(async()=>{
 const b=await chromium.launch({executablePath:process.env.EXE,args:['--enable-unsafe-swiftshader']})
 try{
 const p=await b.newPage({viewport:{width:390,height:820}})
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 p.on('dialog',d=>{errors.push(d.message());d.dismiss()})
 await p.addInitScript(()=>{
   window.events33=[]
   const start=AudioBufferSourceNode.prototype.start
   AudioBufferSourceNode.prototype.start=function(...args){
     if(this.buffer?.length===6720)events33.push([args[0],this.buffer.getChannelData(0).reduce((sum,v)=>sum+v*v,0)])
     return start.apply(this,args)
   }
 })
 await p.goto(require('url').pathToFileURL(process.cwd()+'/index.html').href)
 const mouse=await p.locator('#keys button:nth-child(2)').boundingBox()
 await p.mouse.move(mouse.x+mouse.width/2,mouse.y+mouse.height-10)
 await p.mouse.down()
 assert(await p.evaluate(()=>current===0&&source!==null))
 await p.mouse.up()
 await p.keyboard.down('z')
 await p.keyboard.down('x')
 assert.equal(await p.evaluate(()=>current),2)
 await p.keyboard.up('x')
 assert.equal(await p.evaluate(()=>current),0)
 await p.keyboard.up('z')
 await p.click('#keep')
 await p.keyboard.press('x')
 assert(await p.evaluate(()=>current===2))
 await p.click('#vibrato')
 assert(await p.evaluate(()=>modulator&&modulator.loop))
 await p.click('#vibrato')
 await p.evaluate(()=>{tuning.value=8100;tuning.oninput()})
 assert(await p.evaluate(()=>netlist(false).includes('RW1 w b4 8100')&&current===2))
 await p.click('#fault')
 assert(await p.evaluate(()=>!source&&netlist(false).includes('RK3 reg tap29 1e12')))
 await p.click('#fault');await p.click('#keep')
 await p.evaluate(()=>{tuning.value=8700;tuning.oninput()})
 for(const id of ['deck','ltdeck']){
   const [d]=await Promise.all([p.waitForEvent('download'),p.click('#'+id)])
   const txt=require('fs').readFileSync(await d.path(),'utf8')
   assert.equal(txt.includes('threads=1'),id==='ltdeck')
   assert(txt.includes('RK3 reg tap29 0.02'))
 }
 const duration=await p.evaluate(()=>Array.from(document.querySelectorAll('video'),v=>v.duration))
 assert(duration[0]>475&&duration[1]>65)
 assert(await p.evaluate(()=>document.querySelectorAll('audio')[0].duration>10&&document.querySelectorAll('audio')[1].duration>.51))
 await p.click('#jumpA');await p.click('#jumpB')
 assert(await p.evaluate(()=>videos[0].currentTime>181&&videos[1].currentTime>=19.9))
 await p.click('#compare')
 await p.click('#jumpBass')
 assert(await p.evaluate(()=>videos[0].currentTime>387))
 await p.locator('#rhythmKey').scrollIntoViewIfNeeded()
 const key=await p.locator('#rhythmKey').boundingBox()
 await p.mouse.move(key.x+key.width/2,key.y+key.height*.6)
 await p.mouse.down()
 assert(await p.evaluate(()=>bassDown&&!timer&&!source&&netlist(false).includes('R3_32 Y7 D3 12k')))
 await p.keyboard.down('z')
 assert(await p.evaluate(()=>bassDown&&current===0&&source))
 await p.mouse.up()
 assert(await p.evaluate(()=>!bassDown&&current===0&&source))
 await p.keyboard.down('Space');await p.keyboard.down('x')
 assert(await p.evaluate(()=>bassDown&&current===2&&!timer))
 await p.keyboard.up('Space');await p.keyboard.up('z');await p.keyboard.up('x')
 await p.click('#combine')
 await p.click('#tones button:nth-child(2)');await p.click('#tones button:nth-child(3)')
 await p.keyboard.down('x')
 assert(await p.evaluate(()=>activeTones.size===2&&source.buffer.length>1000))
 await p.keyboard.up('x');await p.click('#combine')
 await p.click('#acc')
 await p.waitForFunction(()=>events33.length>=4,null,{timeout:12000})
 const clock=await p.evaluate(()=>events33.slice(0,4))
 assert(clock.every(([t,v],i)=>v>0&&Math.abs(t-clock[0][0]-i*60/112)<.00001))
 await p.keyboard.down('Space')
 assert(await p.evaluate(()=>timer&&bassDown))
 await p.keyboard.up('Space');await p.click('#acc')
 assert(await p.evaluate(()=>!timer&&!bassDown))
 const point=await p.evaluate(()=>{spread.value=100;spread.oninput();return viewer.project('BG4')})
 await p.locator('#stage canvas').click({position:point})
 assert.match(await p.locator('#partInfo').innerText(),/BG4/)
 await p.click('#reset')
 const n=await p.evaluate(()=>{
 let count=0
 for(const enabled of [false,true]){
 bassLock.checked=enabled;syncBass()
 for(let m=0;m<2;m++){
 engine.selectedIndex=m;engine.onchange()
 for(const b of tones.children){
 b.click()
 for(let k=0;k<32;k++){
 held.set(1,k);play()
 if(current===k&&source.buffer.getChannelData(0).some(x=>x>.01))count++
 }}
 held.clear();play()}}
 bassLock.checked=false;syncBass();metronome.checked=false
 for(let j=0;j<2;j++)for(let n=0;n<3;n++){
   meter.selectedIndex=n;styleMode.selectedIndex=j;acc.click()
   if(!timer)throw Error('beat');acc.click()
 }
 acc.click()
 if(!timer)throw Error('beat')
 power.click()
 if(timer||on||source||document.documentElement.scrollWidth>390)throw Error('power or layout')
 return count
 })
 assert.equal(n,640);assert.deepEqual(errors,[])
 await p.setViewportSize({width:1200,height:900})
 await p.evaluate(()=>{power.click();engine.selectedIndex=0;engine.onchange();meter.value=4;styleMode.selectedIndex=0;tones.children[1].click();held.set(1,14);play();held.clear();play();window.scrollTo(0,0)})
 await p.screenshot({path:'preview.png',fullPage:true})
 require('fs').writeFileSync('ui-report.json',JSON.stringify({chromium:b.version(),buffers:n,duration,errors,mobile:390,pick:'BG4',exports:2,beatModes:6,clock,bassIndependent:true},null,2))
 console.log(n,'buffers OK')
 }finally{await b.close()}
})()
