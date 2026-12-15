// Standard compressed format. Generate isolated project sources, never reuse document identities.
import fs from 'node:fs'
import {populate} from './front-parts.mjs'
import {annotate} from './notes.mjs'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import {translate,isComponent,describe} from '../easyeda-standard-mcp/server/dist/symbol.js'
const root=new URL('../',import.meta.url)
const load=f=>JSON.parse(fs.readFileSync(new URL(f,root)))
const baseline=load('SDQ-1/eda/Jiaying-SDQ-1-modular.json')
const lib=Object.fromEntries(baseline.schematics.flatMap(p=>p.dataStr.shape.filter(isComponent)).map(s=>[describe(s).ref,s]))
const base=load('SDQ-1/eda/native-page-template.json')
const templates={R:'1R9',C:'1C5',S:'S29',B:'BT1',Y:'Y',D:'1D1',W:'W1',Q:'BG2',P:'BG11',H:'1R10'}
const folders=['JDQ33','KDD3786','JDQ49','JDQ49A']
let n=10000,shapes,term,lines,ports,used,project,model,needed
const id=()=>'gge'+(++n)
const magic=r=>createHash('sha256').update(model.folder+r).digest('hex').slice(0,16)
const txt=(x,y,v,size=9,color='#15365C',type='L',anchor='start')=>['T',type,x,y,0,color,'Arial',size+'pt','','','','comment',v,1,anchor,id(),0,type==='L'?'':'pinpart'].join('~')
function sym(p,x,y,h=false){
  assert(!used.has(p.ref),p.ref);used.add(p.ref)
  const {ref,value,nets,kind}=p
  let s
  if(kind==='X'){
    const height=20+Math.ceil(nets.length/2)*20
    const top=y-height/2, a=x-35,b=x+35
    const sub=[['LIB',x,y,'package`NONE`spicePre`X`spiceSymbolName`'+value+'`','',0,id(),'','',0,magic(ref),'yes','yes','','',''].join('~'),
      txt(x,top-20,ref,8,'#15365C','P','middle'),txt(x,top-7,value,8,'#356088','N','middle'),
      ['R',a,top,'','',70,height,'#974246',1,0,'none',id(),0].join('~')]
    for(let j=0;j<nets.length;j++){
      const left=j<Math.ceil(nets.length/2),d=left?1:-1,k=j+1,u=left?a-10:b+10,v=top+(left?k:nets.length-j)*20
      sub.push('P~show~0~'+k+'~'+u+'~'+v+'~'+(left?180:0)+'~'+id()+'~0^^'+u+'~'+v+'^^M '+u+' '+v+' h '+10*d+'~#880000^^0~'+u+'~'+v+'~0~'+k+'~start~~~#0000FF^^1~'+(u+d*15)+'~'+(v+3)+'~0~'+k+'~'+(left?'start':'end')+'~Arial~7pt~#0000FF^^0~'+u+'~'+v+'^^0~M '+u+' '+v+' l 3 3')
    }
    s=sub.join('#@$')
  }else{
    const orient=h==='capLeft'?true:h==='zenerUp'?false:h
    s=translate(lib[orient===true?(kind==='C'?'1C1':'1R10'):typeof orient==='string'?orient:templates[kind]],x,y,ref,value)
    if(h==='capLeft'||h==='zenerUp')s=reversePins(s,kind,x,y)
    if(!['R','C'].includes(kind)){
      const pieces=s.split('#@$'),head=pieces[0].split('~')
      head[3]='package`NONE`spicePre`'+kind+'`spiceSymbolName`'+value+'`';head[7]='';head[8]='';head[14]=''
      pieces[0]=head.join('~')
      s=pieces.join('#@$')
    }
  }
  const pins=describe(s).pins
  assert.equal(pins.length,nets.length,ref)
  shapes.push(s)
  const map={C:0,B:1,E:2,A:0,K:1}
  return pins.map(pin=>{
    const net=nets[map[pin.name]??Number(pin.number)-1]
    assert(net,ref+' / '+pin.name)
    const pos=[pin.x,pin.y];term.push({pos,net,ref,pin:pin.name})
    return {net,x:pin.x,y:pin.y}
  })
}
function wire(net,x,y,u,v){
  if(x===u&&y===v)return
  assert(x===u||y===v)
  lines.push({net,x,y,u,v})
}
function port(net,x,y,d=-1){
  ports.push({net,pos:[x,y]})
  const a=x+5*d,b=x+20*d
  shapes.push(['F~part_netLabel_netPort~'+x+'~'+y+'~0~'+id()+'~~0',x+'~'+y,[net,'#0000FF',b+d*2,y+3.5,0,d<0?'end':'start',1,'Times New Roman','8pt','flag_'+id()].join('~'),
   'PL~'+[x,y,a,y+5,b,y+5,b,y-5,a,y-5,x,y].join(' ')+'~#0000FF~1~0~transparent~'+id()+'~0'].join('^^'))
}
function start(name,detail){
  const no=String(project.schematics.length+1).padStart(2,'0')
  const title=no+' '+name,d=structuredClone(base)
  delete d.head.uuid
  shapes=d.shape
  assert.equal(shapes.length,1)
  shapes[0]=shapes[0].replace('~Sheet_1~','~'+title+'~')
  project.schematics.push({title,docType:'1',description:detail||name,dataStr:d})
  shapes.push(txt(55,-750,no+'    '+(detail||name).toUpperCase(),15),txt(55,-723,model.title+'    /    '+model.scope,8,'#446081'))
  term=[];lines=[];ports=[]
}
function finish(){
  const degree=new Map(),network=new Map()
  function end(pos,net){
    let key=pos.join(' ')
    assert(!network.has(key)||network.get(key)===net,'short '+key)
    network.set(key,net);degree.set(key,(degree.get(key)||0)+1)
  }
  for(const {pos,net} of [...term,...ports])end(pos,net)
  const points=[...term,...ports].map(q=>q.pos).concat(lines.flatMap(p=>[[p.x,p.y],[p.u,p.v]]))
  const unique=Array.from(new Map(points.map(p=>[p.join(' '),p])).values())
  const original=lines
  lines=[]
  for(const {net,x,y,u,v} of original){
    const on=unique.filter(([a,b])=>a>=Math.min(x,u)&&a<=Math.max(x,u)&&b>=Math.min(y,v)&&b<=Math.max(y,v)).sort(([a,b],[c,d])=>a-c||b-d)
    for(let k=1;k<on.length;k++)wire(net,...on[k-1],...on[k])
  }
  for(const {net,x,y,u,v} of lines){
    end([x,y],net);end([u,v],net)
    shapes.push('W~'+[x,y,u,v].join(' ')+'~#008800~1~0~none~'+id()+'~0')
  }
  for(const [key,k] of degree){
    const [a,b]=key.split(' ').map(Number)
    assert(k>=2&&a>=20&&a<=1125&&b>=-710&&b<=-95,key+' '+k)
    if(k>2)shapes.push('J~'+a+'~'+b+'~2.5~#008800~'+id()+'~0')
  }
}
function blocks(name,parts){
  if(!parts.length)return
  const total=Math.ceil(parts.length/6)
  for(let k=0;k<total;k++){
    const items=parts.slice(k*6,k*6+6)
    start(name+' IO'+(total>1?' '+(k+1):''),name+'   /   Pin assignments')
    let cols=Math.min(3,items.length)
    items.forEach((p,j)=>{
      const x=5*Math.round((575+(j%cols-(cols-1)/2)*340)/5),y=items.length>3?-545+280*Math.floor(j/cols):-400
      for(let pin of sym(p,x,y)){
        const d=pin.x<x?-1:1
        wire(pin.net,pin.x,pin.y,pin.x+d*35,pin.y)
        port(pin.net,pin.x+d*35,pin.y,d)
      }
    })
    finish()
  }
}
// Lay out the two regulator branches and the astable by circuit topology.
// Preserve electrical pin numbers when reversing a vertical diode or a horizontal capacitor.
function reversePins(s,kind,x,y){
  return s.split('#@$').map(t=>{
    if(t.startsWith('P~')){
      const a=t.split('^^').map(v=>v.split('~')), num=3-Number(a[0][3])
      a[0][3]=a[4][4]=num
      a[3][4]=kind==='D'?(num===1?'A':'K'):num
      return a.map(v=>v.join('~')).join('^^')
    }
    if(kind==='D'&&t.startsWith('PL~')){
      const f=t.split('~')
      f[1]=f[1].split(' ').map((v,i)=>i%2?2*y-Number(v):v).join(' ')
      if(f[1]=== [x-8,y-7,x+8,y-7].join(' '))f[1]=[x-8,y-11,x-8,y-7,x+8,y-7,x+8,y-3].join(' ')
      return f.join('~')
    }
    return t
  }).join('#@$')
}
function jdFront(name,items){
  const byRef=Object.fromEntries(items.map(p=>[p.ref,p]))
  const part=(r,x,y,h)=>sym(byRef[r],x,y,h)
  const trace=(net,...coords)=>{for(let i=0;i+3<coords.length;i+=2)wire(net,...coords.slice(i,i+4))}
  const rail=(net,x,y,z)=>{wire(net,x,y,z,y);port(net,x,y)}
  if(name==='Power'){
    start(name,'Power   /   Battery and regulated supplies')
    const top=-595,gnd=-195
    rail('VCC',135,top,855);rail('GND',135,gnd,965)
    for(const [r,x] of [['BT1',135],['C2_11',245]]){
      part(r,x,-395);wire('VCC',x,top,x,-415);wire('GND',x,-375,x,gnd)
    }
    for(const [x,r,d,q,c,z,out] of [[365,'R55','D2','Q16','C33','Z8','VREG'],[735,'R2_17','D2_3','Q2_8','C2_10','Z6','R_REG']]){
      part(r,x,-510);part(d,x,-300,'zenerUp');part(q,x+120,-420);part(c,x+230,-275)
      wire('VCC',x,top,x,-530);wire('VCC',x+120,top,x+120,-440)
      wire(z,x,-490,x,-320);wire(z,x,-420,x+100,-420)
      wire('GND',x,-280,x,gnd)
      trace(out,x+120,-400,x+120,-360,x+255,-360)
      port(out,x+255,-360,1);wire(out,x+230,-360,x+230,-295)
      wire('GND',x+230,-255,x+230,gnd)
    }
    finish();return
  }
  start(name,'Master oscillator   /   Cross-coupled timing network')
  rail('VREG',255,-640,875);rail('GND',255,-145,875)
  part('R7',255,-510);part('R10',875,-510)
  part('Q3',255,-215,'BG1');part('Q4',875,-215)
  for(const [x,n,d] of [[255,'C3',-1],[875,'C4',1]]){
    wire('VREG',x,-640,x,-530);wire(n,x,-490,x,-235)
    wire(n,x,-420,x+d*60,-420);port(n,x+d*60,-420,d)
    wire('GND',x,-195,x,-145)
  }
  port('TAP0',390,-595);trace('TAP0',390,-595,455,-595,455,-565)
  part('R8',455,-545);part('RW1',455,-460)
  wire('W',455,-525,455,-480);trace('W',455,-500,495,-500,495,-460,475,-460)
  part('RW2',675,-545);part('R9',675,-460)
  wire('VREG',675,-640,675,-565);trace('VREG',675,-585,715,-585,715,-545,695,-545)
  wire('T',675,-525,675,-480)
  part('C5',355,-370,true);part('C6',775,-370,'capLeft')
  wire('C3',255,-370,335,-370);wire('C4',795,-370,875,-370)
  wire('B4',375,-370,455,-370);wire('B3',675,-370,755,-370)
  trace('B4',455,-440,455,-265,800,-265,800,-215,855,-215)
  trace('B3',675,-440,675,-305,330,-305,330,-215,275,-215)
  finish()
}
function generic(name,items){
  if(model.folder==='JDQ33'&&['Power','Oscillator'].includes(name))return jdFront(name,items)
  if(name==='Power'&&items.length===2&&items[1].ref==='PS1'){
    start(name,'Power and reference rails')
    const [battery,ps]=items
    sym(battery,265,-385);sym(ps,645,-390)
    wire('VCC',265,-405,265,-400-80)
    wire('VCC',265,-480,525,-480);wire('VCC',525,-480,525,-400);wire('VCC',525,-400,600,-400)
    port('VCC',265,-480)
    wire('GND',265,-365,265,-290);wire('GND',265,-290,525,-290)
    wire('GND',525,-290,525,-380);wire('GND',525,-380,600,-380);port('GND',265,-290)
    wire('VREG',690,-400,860,-400);port('VREG',860,-400,1)
    shapes.push(txt(240,-540,'Battery',11),txt(585,-540,'Reference interface',11),txt(595,-255,'Model assumes a regulated 5 V rail.',9))
    finish();return
  }
  const special=items.filter(p=>p.kind==='X')
  let parts=items.filter(p=>p.kind!=='X')
  const count=Math.ceil(parts.length/25)
  for(let i=0;i<count;i++){
    const deck=parts.slice(i*Math.ceil(parts.length/count),(i+1)*Math.ceil(parts.length/count))
    start(name+(count>1?' '+(i+1):''))
    const cols=deck.length<=6?3:deck.length<=12?4:5,rows=Math.ceil(deck.length/cols)
    const spacing=Math.min(190,Math.floor(595/rows/10)*10)
    for(let r=0;r<rows;r++){
      let y=-405+(r-(rows-1)/2)*spacing
      let group=deck.slice(r*cols,(r+1)*cols)
      let rails=[[],[]]
      group.forEach((p,j)=>{
        const x=575+(j-(group.length-1)/2)*210
        const points=sym(p,x,y)
        for(let pin of points){
          if(pin.y===y){
            const side=pin.x>x?1:-1,u=pin.x+side*15
            wire(pin.net,pin.x,y,u,y);port(pin.net,u,y,side)
          }else{
            const upper=pin.y<y,v=y+(upper?-40:40)
            wire(pin.net,x,pin.y,x,v)
            rails[upper?0:1].push({...pin,y:v})
          }
        }
      })
      for(let rail of rails)for(let j=0;j<rail.length;j++){
        const a=rail[j],prev=rail[j-1]
        if(prev?.net===a.net)wire(a.net,prev.x,a.y,a.x,a.y)
        else port(a.net,a.x,a.y,-1)
      }
    }
    finish()
  }
  blocks(name,special)
}
function dividers(name,items){
  for(let i=0;i<items.length;i+=20){
    const pair=items.slice(i,i+20)
    start(name+(items.length>20?' '+(i/20+1):''),'Frequency division   /   '+name+'   /   '+(i/20+1))
    for(let j=0;j<pair.length;j+=10){
      const [input,feed,a,b,r,s,c,d,q,u]=pair.slice(j,j+10)
      const x=pair.length===10?335:j?695:135,z=pair.length===10?815:x+320,m=(x+z)/2
      const [l,h]=[x+110,z-110]
      const line=(net,...v)=>{for(let k=0;k+3<v.length;k+=2)wire(net,...v.slice(k,k+4))}
      const rail=feed.nets[1]
      sym(feed,m,-620);port(feed.nets[0],m,-665);wire(feed.nets[0],m,-665,m,-640)
      sym(input,x+55,-565,true);wire(input.nets[0],x,-565,x+35,-565);port(input.nets[0],x,-565)
      wire(rail,x+75,-565,m,-565);wire(rail,m,-600,m,-525)
      line(rail,x,-475,x,-525,z,-525,z,-475)
      sym(a,x,-455);sym(b,z,-455);sym(q,x,-215,'BG1');sym(u,z,-215)
      for(const [pos,R,C,v,k,dir] of [[x,r,c,l,a.nets[1],1],[z,s,d,h,b.nets[1],-1]]){
        wire(k,pos,-435,pos,-235)
        sym(R,pos+55*dir,-390,true);sym(C,pos+55*dir,-325,true)
        for(const y of [-390,-325]){
          wire(k,pos,y,pos+35*dir,y)
          wire(R.nets[dir>0?1:0],pos+75*dir,y,v,y)
        }
        wire(R.nets[dir>0?1:0],v,-390,v,-325)
        wire('GND',pos,-195,pos,-130);port('GND',pos,-130,-dir)
        port(k,pos,-275,-dir)
      }
      line(q.nets[1],h,-325,h,-295,x+50,-295,x+50,-215,x+20,-215)
      line(u.nets[1],l,-325,l,-260,z-50,-260,z-50,-215,z-20,-215)
    }
    finish()
  }
}
function keybank(name,items){
  start(name,'Pitch ladder   /   '+name)
  const chain=items.filter(q=>q.kind!=='S'),keys=items.filter(q=>q.kind==='S')
  const count=Math.ceil(chain.length/7),step=Math.ceil(chain.length/count)
  for(let i=0;i<count;i++){
    let group=chain.slice(i*step,(i+1)*step),y=-450+(i-(count-1)/2)*180
    const x=130
    port(group[0].nets[0],x,y+60)
    let last
    group.forEach((r,j)=>{
      const left=x+j*125,right=left+125
      const net=r.nets.at(-1),sw=keys.find(q=>q.nets[1]===net)
      if(r.kind==='W'){
        const u=left+65
        sym(r,u,y+30);wire(r.nets[0],left,y+60,left,y-5);wire(r.nets[0],left,y-5,u,y-5)
        wire(r.nets[0],u,y-5,u,y+10);wire(r.nets[0],u,y-5,u+30,y-5);wire(r.nets[0],u+30,y-5,u+30,y+30)
        wire(r.nets[0],u+30,y+30,u+20,y+30)
        wire(net,u,y+50,u,y+60);wire(net,u,y+60,right,y+60)
      }else{
        sym(r,left+60,y+60,true);wire(r.nets[0],left,y+60,left+40,y+60);wire(net,left+80,y+60,right,y+60)
      }
      if(sw){
        sym(sw,right,y-10);wire(net,right,y+10,right,y+60)
        wire('VREG',right,y-30,right,y-60)
        if(last)wire('VREG',last,y-60,right,y-60)
        else port('VREG',right,y-60)
        last=right
      }
      if(j===group.length-1&&i<count-1)port(net,right,y+60,1)
    })
  }
  finish()
}
function oscillator(name,items){
  start(name,'Master oscillator   /   '+name)
  const [a,b,c,p,q,t,u]=items
  const [x,z]=[280,860]
  sym(a,x,-525);sym(b,680,-525);sym(c,z,-525);sym(p,x+100,-365,true);sym(q,z-100,-365,true)
  sym(t,x,-200,'BG1');sym(u,z,-200)
  wire('VREG',x,-605,z,-605);port('VREG',x,-605)
  for(let j of [x,680,z])wire('VREG',j,-605,j,-545)
  for(let [k,v,d] of [[x,a,-1],[z,c,1]]){
    wire(v.nets[1],k,-505,k,-220);wire(v.nets[1],k,-455,k+d*60,-455);port(v.nets[1],k+d*60,-455,d)
    wire('GND',k,-180,k,-130);port('GND',k,-130,d)
  }
  wire(a.nets[1],x,-365,x+80,-365);wire(c.nets[1],z,-365,z-80,-365)
  function path(net,...c){for(let i=0;i+3<c.length;i+=2)wire(net,...c.slice(i,i+4))}
  path(p.nets[1],x+120,-365,460,-365,460,-255,780,-255,780,-200,z-20,-200)
  path(q.nets[0],z-120,-365,680,-365,680,-295,360,-295,360,-200,x+20,-200)
  wire(b.nets[1],680,-505,680,-365)
  wire(p.nets[1],460,-365,460,-480);port(p.nets[1],460,-480)
  finish()
}
function keyboard(items){
  const keys=items.filter(p=>p.kind==='S'),res=items.filter(p=>p.kind==='R')
  const jd=model.folder==='JDQ33'
  const columns=10,rows=Math.ceil(keys.length/columns)
  start('Keyboard','Key contacts and pitch ladder')
  for(let row=0;row<rows;row++){
    const count=Math.min(columns,keys.length-row*columns)
    const y=-625+row*145,top=y-40,low=y+65
    const common=jd?'VREG':'GND',start=jd?155:195
    port(common,start,top)
    for(let j=0;j<count;j++){
      let index=row*columns+j,x=start+j*90
      const sw=keys[index],net=sw.nets[jd?1:0]
      assert(sw.nets[jd?0:1]===common)
      const oriented=jd?sw:{...sw,nets:[...sw.nets].reverse()}
      sym(oriented,x,y);wire(common,x,y-20,x,top);wire(net,x,y+20,x,low)
      if(j)wire(common,x-90,top,x,top)
      let p=res[index]
      if(jd&&j===0)port(net,x,low)
      if(!p)continue
      let a=jd?x:x-90
      sym(p,a+45,low,true)
      wire(p.nets[0],a,low,a+25,low);wire(p.nets[1],a+65,low,a+90,low)
      if(jd&&j===count-1)port(p.nets[1],a+90,low,1)
      if(!jd&&j===0)port(p.nets[0],a,low)
      if(!jd&&j===count-1&&row<rows-1)port(net,x,low,1)
    }
  }
  finish()
}
for(let folder of folders){
  model=load(folder+'/eda/modules.json')
  project={...baseline,title:model.title,description:model.scope,schematics:[]}
  used=new Set()
  const order=Object.keys(model.modules).sort((a,b)=>['Select','Audio','Voice Mix'].includes(a)-['Select','Audio','Voice Mix'].includes(b))
  for(let key of order){
    const parts=model.modules[key]
    if(key==='Keyboard')keyboard(parts)
    else if(key.startsWith('Div'))dividers(key,parts)
    else if(key.startsWith('Keys '))keybank(key,parts)
    else if(key.startsWith('Osc '))oscillator(key,parts)
    else generic(key,parts)
  }
  const m=project.schematics.length
  project.schematics.forEach(({dataStr:d},i)=>{d.shape[0]=d.shape[0].replace('~1/1~','~'+(i+1)+'/'+m+'~')})
  assert.equal(used.size,Object.values(model.modules).flat().length)
  if(folder==='JDQ33')annotate(populate(project))
  fs.writeFileSync(new URL(folder+'/eda/'+model.title.replaceAll(' ','-')+'.json',root),JSON.stringify(project))
  console.log(project.title,used.size,m,JSON.stringify(project).length)
}
