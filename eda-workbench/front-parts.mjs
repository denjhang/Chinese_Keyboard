// Convert the two topology-based pages to Standard catalog instances. Pin roles, not package
// numbers, determine connections. Keep the contiguous traces and update their endpoints.
import {fromCatalog,translate,describe,isComponent} from '../easyeda-standard-mcp/server/dist/symbol.js'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const folder=new URL('../JDQ33/eda/',import.meta.url)
const cache=new URL('../lceda-mcp/local/standard-symbols/',import.meta.url)
const read=u=>JSON.parse(fs.readFileSync(u))
const refs={
 BT1:['C70374','9V','turn'],R55:['C22975','2k','turn'],R2_17:['C22975','2k','turn'],
 D2:['C2125','MMSZ5238B','turn'],D2_3:['C3041401','HZ7A3','turn'],
 Q16:['C2148','S9014'],Q2_8:['C2148','S9014'],Q3:['C2148','S9014','mirror'],Q4:['C2148','S9014'],
 C33:['C970695','220u','turn'],C2_10:['C970676','47u','turn'],C2_11:['C970684','100u','turn'],
 R7:['C22978','3.3k','turn'],R8:['C25804','10k','turn'],R9:['C22809','15k','turn'],R10:['C23189','5.6k','turn'],
 RW1:['C34846','10k','mirror'],RW2:['C34846','10k','mirror'],C5:['C100042','10n'],C6:['C107097','6.8n','mirror']
}
const entries={}
export function place(old,spec,records=entries){
 const {x,y,ref,pins,value}=describe(old)
 const [code,label,op,opt={}]=spec??refs[ref]
 const raw=read(new URL(code+'.json',cache)),a=raw.dataStr.head.c_para
 const template=fromCatalog(raw,code),base=describe(template)
 const s=translate(template,base.x,base.y,ref,label)
 const mirror=op==='mirror',turn=op==='turn',left=op==='left',down=op==='down'
 let ox,oy
 if(opt.origin){[ox,oy]=opt.origin}
 else if(ref.startsWith('Q')){const c=base.pins.find(p=>p.name==='C');ox=c.x;oy=c.y+20}
 else{
  let [l,r]=[base.pins.find(p=>p.number==='1'),base.pins.find(p=>p.number===(ref.startsWith('RW')?'3':'2'))]
  ox=(l.x+r.x)/2;oy=(l.y+r.y)/2
 }
 const rot=(u,v)=>turn?[-v,u]:left?[v,-u]:[mirror?-u:u,down?-v:v]
 const pos=(u,v)=>{let [p,q]=rot(Number(u)-ox,Number(v)-oy);return [+(p+x).toFixed(4),+(q+y).toFixed(4)]}
 const angle=v=>turn?(Number(v)+270)%360:left?(Number(v)+90)%360:mirror?(540-Number(v))%360:down?(360-Number(v))%360:Number(v)
 function pair(f,i){[f[i],f[i+1]]=pos(f[i],f[i+1])}
 function path(s){
  const a=s.trim().split(/\s+/)
  for(let j=0;j<a.length;){
    const cmd=a[j++]
    if(cmd==='Z')continue
    if(cmd==='A'){assert(a[j]===a[j+1]);if(mirror||down)a[j+4]=1-Number(a[j+4]);j+=5}
    else if(cmd==='h'||cmd==='v'){
     let [u,v]=rot(cmd==='h'?+a[j]:0,cmd==='v'?+a[j]:0)
     a[j-1]=u?'h':'v';a[j++]=u||v;continue
    }else assert(cmd==='M'||cmd==='L',s)
    pair(a,j);j+=2
  }
  return a.join(' ')
 }
 const [h,...items]=s.split('#@$'),hd=h.split('~')
 pair(hd,1);hd[4]=turn?'270':left?'90':'';hd[5]=0
 // EasyEDA stores transformed geometry in the instance. Preserve the library and package IDs.
 const parts=[hd.join('~')]
 for(let t of items){
  const f=t.split('~')
  if(f[0]==='T'){
    const source=old.split('#@$').find(k=>k.startsWith('T~'+f[1]+'~')).split('~')
    source[12]=f[1]==='P'?ref:label
    if(!spec&&ref.startsWith('RW')&&f[1]==='N')source[12]='10k 3296W-1-103LF'
    if(!spec&&ref==='BT1'&&f[1]==='N')source[12]='9V C70374'
    if(opt.text){source[2]=opt.text[0];source[3]=opt.text[1]+(f[1]==='N'?14:0);source[14]=opt.text[2]}
    parts.push(source.join('~'));continue
  }
  if(f[0]==='P'){
    const g=t.split('^^').map(v=>v.split('~'))
    for(const [i,j] of [[0,4],[1,0],[3,1],[4,1],[5,1]])pair(g[i],j)
    g[0][6]=angle(g[0][6])
    g[2][0]=path(g[2][0]);g[6][1]=path(g[6][1])
    for(const i of [3,4])if(turn)g[i][3]=(+g[i][3]+270)%360
    parts.push(g.map(k=>k.join('~')).join('^^'));continue
  }
  if(f[0]==='PL'||f[0]==='PG'){
   let points=f[1].trim().split(/\s+/)
   for(let k=0;k<points.length;k+=2)pair(points,k)
   f[1]=points.join(' ')
  }else if(f[0]==='E'){pair(f,1)
  }else if(f[0]==='R'){
   let [u,v]=pos(f[1],f[2]),[p,q]=pos(+f[1]+Number(f[5]),+f[2]+Number(f[6]))
   f[1]=Math.min(u,p);f[2]=Math.min(v,q);f[5]=Math.abs(p-u);f[6]=Math.abs(q-v)
  }else if(['A','PT'].includes(f[0]))f[1]=path(f[1])
  else throw Error(ref+' unsupported '+f[0])
  parts.push(f.join('~'))
 }
 const result=parts.join('#@$'),p=describe(result)
 assert.equal(p.part,code);assert.equal(p.pins.length,pins.length)
 const oldPin=pin=>pins.find(q=>opt.map?q.number===String(opt.map[pin.number]):ref.startsWith('D')?q.name===(pin.name==='C'?'K':pin.name):ref.startsWith('Q')?q.name===pin.name:q.number===pin.number)
 const moves=[]
 for(const pin of p.pins){
  const prev=oldPin(pin);assert(prev,ref)
  const diff=Math.abs(pin.x-prev.x)+Math.abs(pin.y-prev.y)
  if(diff){assert(spec||diff===5&&(ref==='C5'||ref==='C6'||ref.startsWith('RW')),ref+' '+diff);moves.push([prev.x,prev.y,pin.x,pin.y])}
 }
 records[ref]={ref,code,manufacturer:a.Manufacturer,model:a['Manufacturer Part'],package:p.package,symbol:p.symbol,footprint:p.footprint,label:p.value,original:value,pins:p.pins.map(pin=>[pin.number,pin.name,oldPin(pin).number])}
 return {result,moves}
}
export function populate(doc){
 for(const page of doc.schematics.slice(0,2)){
  let moves=[]
  page.dataStr.shape=page.dataStr.shape.map(t=>{
    if(!isComponent(t))return t
    const placed=place(t)
    moves.push(...placed.moves)
    return placed.result
  }).map(t=>{
    if(!t.startsWith('W~'))return t
    const f=t.split('~'),z=f[1].split(' ').map(Number)
    for(const i of [0,2]){
      const m=moves.find(([x,y])=>x===z[i]&&y===z[i+1])
      if(m){z[i]=m[2];z[i+1]=m[3];m[4]=(m[4]||0)+1}
    }
    f[1]=z.join(' ');return f.join('~')
  })
  assert(moves.every(m=>m[4]===1))
 }
 assert.equal(Object.keys(entries).length,20)
 fs.writeFileSync(new URL('catalog.json',folder),JSON.stringify(entries,null,2))
 const fields=['ref','code','manufacturer','model','package','label','original','symbol','footprint']
 fs.writeFileSync(new URL('catalog.csv',folder),'\ufeff'+fields.join(',')+'\n'+Object.values(entries).map(row=>fields.map(k=>JSON.stringify(row[k])).join(',')).join('\n')+'\n')
 return doc
}
