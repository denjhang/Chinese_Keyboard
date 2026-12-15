import {describe,isComponent} from '../../easyeda-standard-mcp/server/dist/symbol.js'
import {place} from '../../eda-workbench/front-parts.mjs'
import {annotate} from '../../eda-workbench/notes.mjs'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const loc=f=>new URL(f,import.meta.url)
const read=f=>JSON.parse(fs.readFileSync(loc(f)))
const doc=read('before-parts/Jiaying-SDQ-1-readback.json')
const inventory=read('resistor-stock.json'),catalog={}
const caps=['','C106858','C23630','C100042','C106218','C23630','C106218','C107052','C107052','C96090','C576964','C107052','C107052','C970684']
const hard={
 K2:['C6917318','KCD11-2P-R','turn'],
 J:['C130239','DC-005-20A','down',{origin:[420,310],map:{1:3,2:1,3:2},text:[185,-414,'end']}],
 BT1:['C20079','6V XH-2A','',{origin:[20,-5],text:[184,-282,'end']}],
 '1RW1':['C34846','10k 3296W-1-103LF','mirror',{origin:[4,10]}],
 '1RW2':['C6675527','15k 3386P-1-153T','turn',{origin:[-1,5]}],
 W1:['C97444','10k RK097111080J','mirror',{origin:[4,10]}],
 K1:['C319011','SS-12D10L9','left',{origin:[400,280],text:[200,-453,'middle']}],
 Y:['C530532','8r 0.5W','down',{origin:[410,305],text:[975,-440,'middle']}]
}
function spec(p){
 const {ref,value,pins}=p
 if(hard[ref])return hard[ref]
 if(/^1D/.test(ref))return ['C2099','1N4148W','left',{map:{1:2,2:1}}]
 if(/^S\d+$/.test(ref))return ['C455278','TS-1088C','turn',{text:[p.x+10,p.y-4,'start']}]
 if(/^1C/.test(ref)){
   const i=Number(ref.slice(2))
   return [caps[i],value.replace('*',''),i===1?'left':i===5||i===10?'turn':i===13?'mirror':'',i===13?{map:{1:2,2:1}}:{}]
 }
 if(/^[12]R\d+$/.test(ref)){
    const ohms=Math.round(parseFloat(value)*(value.endsWith('k')?1000:1))
    return [inventory[ohms].id,value,pins[0].x===pins[1].x?'turn':'']
 }
 throw Error(ref)
}
let eid=800000
for(const page of doc.schematics){
 let moves=[],extras=[]
 function trace(...pts){
   for(let j=0;j+3<pts.length;j+=2)extras.push('W~'+pts.slice(j,j+4).join(' ')+'~#008800~1~0~none~gge'+(++eid)+'~0')
 }
 let shapes=page.dataStr.shape.map(t=>{
   if(!isComponent(t))return t
   const p=describe(t)
   if(p.ref.startsWith('BG')){
     const source=read('../../lceda-mcp/local/standard-symbols/'+p.part+'.json')
     const raw=source.dataStr.head.c_para
     assert.equal(source.uuid,p.symbol);assert.equal(source.dataStr.head.puuid||source.packageDetail.uuid,p.footprint)
     assert.equal(raw['Manufacturer Part'],p.value)
     catalog[p.ref]={ref:p.ref,code:p.part,manufacturer:raw.Manufacturer,model:p.value,package:p.package,symbol:p.symbol,footprint:p.footprint,label:p.value,original:p.value,pins:p.pins.map(pin=>[pin.number,pin.name,pin.number])}
     return t
   }
   const s=place(t,spec(p),catalog)
   for(const m of s.moves){
     if(p.ref==='J'||p.ref==='K1')continue
     assert(m[0]===m[2]||m[1]===m[3],p.ref+' '+m)
     moves.push(m)
   }
   return s.result
 })
 shapes=shapes.filter(t=>{
   if(!t.startsWith('W~'))return true
   return !['240 -515 240 -440','240 -380 240 -300','290 -410 330 -410','330 -410 330 -195',
     '120 -430 150 -430','120 -370 150 -370','210 -400 250 -400'].includes(t.split('~')[1])
 })
 if(page.title==='01 Power'){
   trace(240,-515,240,-420)
   trace(240,-410,275,-410,275,-330,240,-330,240,-300)
   trace(240,-400,330,-400,330,-195)
   extras.push('T~L~90~-370~0~#356088~Arial~8pt~~~~comment~Center negative~1~start~gge'+(++eid)+'~0~')
 }
 if(page.title==='06 Audio'){
   trace(120,-430,165,-430,165,-420,180,-420)
   trace(120,-370,165,-370,165,-380,180,-380)
   trace(180,-400,140,-400,140,-335,235,-335,235,-400,250,-400)
 }
 page.dataStr.shape=shapes.concat(extras).map(t=>{
   if(!t.startsWith('W~'))return t
   const f=t.split('~'),z=f[1].split(' ').map(Number)
   for(let i of [0,2]){
     const m=moves.find(a=>a[0]===z[i]&&a[1]===z[i+1])
     if(m){z[i]=m[2];z[i+1]=m[3];m[4]=(m[4]||0)+1}
   }
   f[1]=z.join(' ');return f.join('~')
 })
 assert(moves.every(m=>m[4]===1),JSON.stringify(moves.filter(m=>m[4]!==1)))
 console.log(page.title,page.dataStr.shape.length)
}
assert.equal(Object.keys(catalog).length,116)
fs.writeFileSync(loc('catalog.json'),JSON.stringify(catalog,null,2))
const fields=['ref','code','manufacturer','model','package','label','original','symbol','footprint']
fs.writeFileSync(loc('catalog.csv'),'\ufeff'+fields.join(',')+'\n'+Object.values(catalog).map(row=>fields.map(k=>JSON.stringify(row[k])).join(',')).join('\n')+'\n')
fs.writeFileSync(loc('Jiaying-SDQ-1-library.json'),JSON.stringify(annotate(doc)))
console.log(Object.keys(catalog).length,new Set(Object.values(catalog).map(row=>row.code)).size)
