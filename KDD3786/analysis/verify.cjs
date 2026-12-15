const { chromium }=require('./package');
(async()=>{
let b=await chromium.launch({executablePath:process.env.EDGE||'C:/Program Files (x86)/Microsoft/EdgeWebView/Application/158.0.4370.61/msedgewebview2.exe',args:['--enable-unsafe-swiftshader'],timeout:15000})
try{
let p=await b.newPage()
p.on('pageerror',e=>console.log(e.message));p.on('console',x=>console.log(x.text().slice(0,150)))
await p.goto(require('url').pathToFile(process.cwd()+'/index.html').href)
await p.keyboard.down('a');await p.waitForTimeout(400)
console.log(await p.locator('#status').textContent())
await p.screenshot({path:'screen.png'})
await p.keyboard.up('a')
await p.click('#play');await p.click('nav button:nth-child(2)');await p.click('#test')
console.log(await p.locator('#calc').textContent())
await p.click('nav button:nth-child(3)');console.log(await p.locator('#photo').evaluate(e=>e.naturalWidth))
await p.click('nav button:nth-child(4)');console.log(await p.locator('video').evaluate(e=>e.src))
}finally{await b.close()}
})()

