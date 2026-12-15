// Build the module pages from the verified symbol set. Never generate or scale the drawing border.
import fs from 'node:fs';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
import {labelResistor} from './resistors.mjs';
import {isComponent,describe,translate} from '../../easyeda-standard-mcp/server/dist/symbol.js';
const dir=fileURLToPath(new URL('./',import.meta.url));
const load=name=>JSON.parse(fs.readFileSync(dir+name,'utf8'));
const src=load('Jiaying-SDQ-1.json').schematics[0].dataStr;
const original=load('original.json');
const native=load('native-page-template.json');
const catalog=new Map(src.shape.filter(isComponent).map(s=>[describe(s).ref,s]));
const project={...original,schematics:[]};
const used=new Set();
let page,objects,segments,ends,anchors,seq=70000;
const id=()=> 'gge'+(++seq);
const Y=y=>y-805;
function start(title,caption) {
  if(page)finish();
  const index=project.schematics.length;
  const d=structuredClone(index===0?original.schematics[0].dataStr:native);
  objects=d.shape=d.shape.filter(s=>s.startsWith('LIB~')&&s.includes('frame_title'));
  assert.equal(objects.length,1);
  assert(objects[0].includes('R~0~-806~~~1149~806~'));
  if(index)objects[0]=objects[0].replace(/~Sheet_1~(?=[^#]*frame_title)/,'~'+title+'~');
  page={docType:'1',title,description:'',dataStr:d};
  project.schematics.push(page);
  segments=[];ends=[];anchors=[];
  note(60,64,caption,15);
}
function note(x,y,label,size=10){
  objects.push(['T','L',x,Y(y),0,'#15365C','Arial',size+'pt','','','','comment',label,1,'start',id(),0].join('~'));
}
function put(ref,x,y){
  assert(!used.has(ref),ref);used.add(ref);
  const symbol=labelResistor(translate(catalog.get(ref),x,Y(y),ref));
  objects.push(symbol);
  for(const pin of describe(symbol).pins)ends.push([pin.x,pin.y]);
}
function w(...a){
  for(let i=0;i+3<a.length;i+=2){
    const [x,y,u,v]=a.slice(i,i+4);
    assert((x===u)!==(y===v),'non-orthogonal or empty wire '+a);
    segments.push([[x,Y(y)],[u,Y(v)]]);
  }
}
function flag(x,y,name,sign=-1){
  const v=Y(y),u=x+5*sign,k=x+20*sign;
  anchors.push([x,v]);
  objects.push(['F~part_netLabel_netPort~'+x+'~'+v+'~0~'+id()+'~~0',x+'~'+v,
    [name,'#0000FF',k+sign*3,v+3.5,0,sign<0?'end':'start',1,'Times New Roman','8pt','flag_'+id()].join('~'),
    'PL~'+[x,v,u,v+5,k,v+5,k,v-5,u,v-5,x,v].join(' ')+'~#0000FF~1~0~transparent~'+id()+'~0'].join('^^'));
}
function finish(){
  const degree=new Map(),edges=new Set();
  const point=p=>{const key=p.join(' ');degree.set(key,(degree.get(key)??0)+1)};
  const pts=[...new Map([...ends,...anchors,...segments.flat()].map(p=>[p.join(' '),p])).values()];
  for(const p of [...ends,...anchors])point(p);
  for(const [[x,y],[u,v]] of segments){
    const on=pts.filter(([a,b])=>a>=Math.min(x,u)&&a<=Math.max(x,u)&&b>=Math.min(y,v)&&b<=Math.max(y,v))
      .sort(([a,b],[c,d])=>a-c||b-d);
    for(let j=1;j<on.length;j++){
      const a=on[j-1],b=on[j],key=[...a,...b].join(' ');
      assert(!edges.has(key),'duplicate wire '+key);edges.add(key);point(a);point(b);
      objects.push('W~'+key+'~#008800~1~0~none~'+id()+'~0');
    }
  }
  for(const [key,n] of degree){
    assert(n>=2,page.title+' free wire or pin '+key);
    if(n>2)objects.push('J~'+key.replace(' ','~')+'~2.5~#008800~'+id()+'~0');
  }
}
start('01 Power','01    POWER SUPPLY AND REFERENCE');
note(145,155,'Battery and external supply');
note(510,155,'Diode reference');
note(830,155,'Bias filter');
put('K2',240,270);put('J',240,395);put('BT1',240,525);
w(240,250,240,200,310,200);flag(310,200,'VCC',1);
w(240,290,240,365);w(240,425,240,505);w(240,545,240,610,330,610);
w(290,395,330,395,330,610);flag(330,610,'GND',1);
put('1R10',640,200);flag(555,200,'VREG');w(555,200,620,200);
w(660,200,720,200);flag(720,200,'VCC',1);
for(let i=0;i<4;i++){
  const y=280+i*90;put('1D'+(i+1),565,y);
  w(565,i===0?200:y-70,565,y-20);
}
w(565,570,565,610);flag(565,610,'GND',1);
put('1C5',860,375);put('1R9',990,375);
flag(860,250,'VREG');w(860,355,860,250,990,250,990,355);
w(860,395,860,505,990,505,990,395);flag(990,505,'VBIAS',1);

start('02 Keyboard','02    KEY CONTACTS AND PITCH LADDER');
for(let row=0;row<3;row++){
  const n=row===2?9:10, y=155+row*205;
  const x=155, last=x+90*(n-1);
  flag(x,y-45,'KEY_BUS');
  w(x,y-45,last,y-45);
  flag(x,y+80,['PITCH','TAP10','TAP20'][row]);
  for(let i=0;i<n;i++){
    const a=x+90*i,j=10*row+i;
    put('S'+(29-j),a,y);w(a,y-45,a,y-20);w(a,y+20,a,y+80);
    if(j===28)continue;
    put('2R'+(j+1),a+45,y+80);
    w(a,y+80,a+25,y+80);w(a+65,y+80,a+90,y+80);
  }
  if(row<2)flag(last+90,y+80,row===0?'TAP10':'TAP20',1);
}

function pair(k,x,z){
  const base=[1,5,11,16][k],i=k*2+1,ci=[1,3,7,11][k];
  const first=k<2;
  const m=Math.round((x+z)/10)*5;
  const a=x+110,b=z-110;
  put('BG'+i,x,555);put('BG'+(i+1),z,555);
  for(const xx of [x,z]){
    w(xx,575,xx,635);
    flag(xx,635,'GND',xx===x?-1:1);
  }
  put('1R'+base,x,275);put('1R'+(base+(k===0?2:3)),z,275);
  w(x,295,x,535);w(z,295,z,535);
  put('1C'+ci,x+55,400);put('1C'+(ci+1),z-55,400);
  w(x,400,x+35,400);w(z-35,400,z,400);
  w(x+75,400,a,400,a,500,z-50,500,z-50,555,z-20,555);
  w(z-75,400,b,400,b,460,x+50,460,x+50,555,x+20,555);
  if(first){
    put('1R'+(base+1),a,275);put('1R'+(k===0?4:7),b,275);
    w(a,295,a,400);w(b,295,b,400);
    for(const [p,name,side] of [[x,'VREG',-1],[a,k?'PITCH':'VREG',1],[b,k?'TRIM':'VBIAS',-1],[z,k?'VBIAS':'VREG',1]]){
      w(p,255,p,185);flag(p,185,name,side);
    }
    if(k===1){w(z,355,z+70,355);flag(z+70,355,'OSC_OUT',1)}
  }else{
    put('1R'+(base+4),m,150);flag(m,110,'VCC');w(m,110,m,130);
    w(m,170,m,215);w(x,255,x,215,z,215,z,255);
    put('1R'+(base+1),x+55,340);put('1R'+(base+2),z-55,340);
    w(x,340,x+35,340);w(z-35,340,z,340);
    w(x+75,340,a,340,a,400);w(z-75,340,b,340,b,400);
    put(k===2?'1C6':'1C9',x+55,150);
    w(x+75,150,a,150,a,215);w(x+35,150,x,150);flag(x,150,k===2?'OSC_OUT':'DIV_LINK');
    if(k===3){
      put('1C10',z+60,275);w(z,215,z+60,215,z+60,255);w(z+60,295,z+60,325);flag(z+60,325,'GND',1);
    }
    if(k===2){w(x,455,x-30,455);flag(x-30,455,'TONE_A');}
    w(z,455,z+30,455);flag(z+30,455,k===2?'DIV_LINK':'TONE_B',1);
  }
}
start('03 Vibrato','03    VIBRATO');
pair(0,320,830);
start('04 Oscillator','04    MASTER OSCILLATOR AND TUNING');
pair(1,425,925);
for(const [y,ref,out] of [[275,'1RW1','KEY_BUS'],[505,'1RW2','TRIM']]){
  put(ref,180,y);w(180,y-20,180,y-65,230,y-65,230,y,200,y);flag(180,y-65,'VREG');
  w(180,y+20,180,y+65);flag(180,y+65,out,1);
}
start('05 Dividers','05    FREQUENCY DIVIDERS');
pair(2,140,455);pair(3,690,1005);
start('06 Audio','06    TIMBRE, VOLUME AND OUTPUT STAGE');
put('K1',180,405);w(120,375,150,375);flag(120,375,'TONE_B');
w(120,435,150,435);flag(120,435,'TONE_A');
put('1R21',270,405);w(210,405,250,405);
put('W1',355,490);w(290,405,355,405,355,470);
w(355,510,355,620);flag(355,620,'GND');
put('1R22',440,490);w(375,490,420,490);put('BG9',545,490);
w(460,490,525,490);w(545,510,545,620);flag(545,620,'GND');
put('1R23',695,190);w(545,470,545,190,675,190);
put('BG10',785,315);put('BG11',785,545);
w(545,315,765,315);w(670,315,670,545,765,545);
w(785,295,785,245);flag(785,245,'VCC',1);
w(785,565,785,620);flag(785,620,'GND',1);
w(785,335,785,525);put('1C13',875,430);w(785,430,855,430);
put('Y',985,315);w(985,295,985,240);flag(985,240,'VCC',1);
w(895,430,985,430,985,335);w(715,190,1060,190,1060,430,985,430);
finish();
assert.equal(used.size,116);
fs.writeFileSync(dir+'Jiaying-SDQ-1-modular.json',JSON.stringify(project,null,2));
console.log(project.schematics.map(s=>[s.title,s.dataStr.shape.filter(isComponent).length]));
