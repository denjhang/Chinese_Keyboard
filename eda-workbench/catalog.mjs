import {fromCatalog,describe} from '../easyeda-standard-mcp/server/dist/symbol.js'
import fs from 'node:fs'
const dir=new URL('../lceda-mcp/local/standard-symbols/',import.meta.url)
fs.mkdirSync(dir,{recursive:true})
const q=process.argv.slice(2)
async function load(){
 while(q.length){
  const code=q.shift()
  if(!/^C\d+$/.test(code))throw Error(code)
  try{
    const f=new URL(code+'.json',dir)
    if(!fs.existsSync(f)){
      let resp=await fetch('https://lceda.cn/api/products/'+code+'/components',{signal:AbortSignal.timeout(18000)})
      if(!resp.ok)throw Error(resp.statusText)
      const {result}=await resp.json()
      if(!result){console.log(code,'no match');continue}
      fs.writeFileSync(f,JSON.stringify(result))
    }
    const raw=JSON.parse(fs.readFileSync(f)),t=fromCatalog(raw,code)
    const {x,y,name,pins,package:pkg}=describe(t)
    console.log(code,name,pkg,raw.dataStr.head.c_para['Manufacturer Part'],pins.map(p=>p.number+':'+p.name+'@'+(p.x-x)+','+(p.y-y)).join('/'),[...new Set(raw.dataStr.shape.map(s=>s.split('~')[0]))].join(','))
  }catch(e){console.log(code,e.message)}
 }
}
await load()
