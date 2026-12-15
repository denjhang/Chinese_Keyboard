// Branch definitions come from the electrical deck. Coordinates only define layout.
function circuitSheet(stage,p,key,flute,volume=.4){
 const parts={},nets=new Set(['0']),probes=[],roads=[]
 const put=(id,a,b,value)=>{parts[id]={a,b,value};nets.add(a);nets.add(b)}
 for(const line of netlist(p,key,flute,volume).split('\n').slice(2)){
   let [id,a,b,v]=line.toLowerCase().split(/\s+/)
   if(!/^[rvcdq]/.test(id))continue
   if(id[0]==='q'){
     const n=id.slice(3)
     put('q'+n,a,v,0);put('base'+n,b,v,0)
   }else put(id,a,b,+v)
 }
 let wires='',icons='',labels='',tags=''
 const path=(d,cls='symbol')=>'<path class="'+cls+'" d="'+d+'"/>'
 function text(x,y,s,cls='caption',anchor='middle'){
   labels+='<text class="'+cls+'" text-anchor="'+anchor+'" x="'+x+'" y="'+y+'">'+s+'</text>'
 }
 function track(net,id,d,sign=1){
   if(!nets.has(net)||id&&!parts[id]&&!['feedLeft1','feedLeft2','feedRight2','drivePair'].includes(id))throw Error('Unknown branch '+net+' '+id)
   const n=roads.push({net,id,sign,d})-1
   wires+='<g data-road="'+n+'">'+path(d,'copper')+(id?path(d,'flow')+'<path class="direction" d="M-5 -4L2 0L-5 4" />':'')+'</g>'
 }
 function wire(net,id,x,y,X,Y,sign=1){track(net,id,'M'+x+' '+y+'L'+X+' '+Y,sign)}
 function node(net,x,y,dx=0,dy=-24,name=net.toUpperCase(),width=100){
   if(!nets.has(net))throw Error('Missing '+net)
   const X=x+dx,Y=y+dy
   const n=probes.push(net)-1
   tags+='<g class="point" data-probe="'+n+'" data-net="'+net+'" tabindex="0" role="button" aria-label="节点 '+net+'">'+
      '<path d="M'+x+' '+y+'L'+X+' '+Y+'"/><circle cx="'+x+'" cy="'+y+'" r="4"/>'+
      '<rect x="'+(X-width/2)+'" y="'+(Y-11)+'" width="'+width+'" height="22" rx="5"/>'+
      '<text x="'+X+'" y="'+(Y+4)+'">'+name+' <tspan>—</tspan></text></g>'
 }
 const join=(x,y)=>icons+='<circle class="solder" cx="'+x+'" cy="'+y+'" r="3.5"/>'
 function ground(x,y){
   icons+=path('M'+(x-12)+' '+y+'h24m-20 5h16m-12 5h8')
   text(x,y+27,'0 V','muted')
 }
 function val(id){
   const v=parts[id].value
   if(id[0]==='c')return v>=1e-6?+(v*1e6).toFixed(2)+'µ':v>=1e-9?+(v*1e9).toFixed(2)+'n':Math.round(v*1e12)+'p'
   return v>=1000?+(v/1000).toFixed(2)+'k':+v.toFixed(2)+'Ω'
 }
 function element(id,x,y,X,Y,dx,dy,label,kind){
   const {a,b}=parts[id],len=Math.hypot(X-x,Y-y),ux=(X-x)/len,uy=(Y-y)/len
   const cx=(x+X)/2,cy=(y+Y)/2,angle=Math.atan2(uy,ux)*180/Math.PI
   const type=kind||id[0]
   const gap=type==='c'?4:type==='d'?9:17
   wire(a,id,x,y,cx-gap*ux,cy-gap*uy)
   wire(b,id,cx+gap*ux,cy+gap*uy,X,Y)
   const shape={r:'M-17 0l3 -7 6 14 6 -14 6 14 6 -14 5 7h2',c:'M-4 -13v26M4 -13v26',
     d:'M-9 -9L8 0L-9 9ZM9 -11v22',v:'M-17 0h12M-5 -16v32M5 -8v16M5 0h12',
     open:'M-17 0l31 -19',closed:'M-17 0H17',speaker:'M-17 0h7v-9h20v18h-20v-9M10 0h7M-10 -9l-9 -15h38l-9 15'}
   icons+='<g class="component" data-id="'+id+'" transform="translate('+cx+' '+cy+') rotate('+angle+')">'+
     '<rect x="-22" y="-19" width="44" height="38" rx="4"/>'+path(shape[type])+'</g>'
   if(label!==false)text(cx+dx,cy+dy,label||id.replace(/^([rc])1_/,'1$1').toUpperCase()+' '+val(id))
 }
 const R=(i,...a)=>element('r1_'+i,...a),C=(i,...a)=>element('c1_'+i,...a)
 function transistor(i,x,y,side,down=1){
   const id='q'+i,{a,b}=parts[id],inward=i===11
   wire(a,id,x,y-62*down,x,y-23*down)
   wire(parts['base'+i].a,'base'+i,x+60*side,y,x+15*side,y)
   // Emitter current is minus the sum of entering base and collector currents.
   wire(parts[id].b,id,x,y+23*down,x,y+62*down,2)
   icons+='<g data-id="'+id+'" class="component" transform="translate('+x+' '+y+') scale('+side+' '+down+')">'+
    '<circle r="29"/>'+path('M15 -16v32M0 -23L15 -8M15 8L0 23'+(inward?'M10 10l-3 9 -6 -6Z':'M1 22l3 -10 7 7Z'))+'</g>'
   text(x-54*side,y+5,'BG'+i,'partname')
   text(x-12*side,y-32*down,'C','muted');text(x-12*side,y+40*down,'E','muted')
   text(x+37*side,y-9,'B','muted')
 }
 if([1,2,3,7].includes(stage)){
   const div=stage===2||stage===3
   const q=stage===7?1:stage===1?3:stage===2?5:7
   const r=({1:5,2:11,3:16,7:1})[stage],c=({1:3,2:7,3:11,7:1})[stage]
   const L=202,A=362,B=538,H=698,Y=220
   const ca='c'+q,cb='c'+(q+1),ba='b'+q,bb='b'+(q+1)
   if(div){
     const feed='feed'+(stage-1),input=stage===2?'c4':'c6'
     R(r+4,450,14,450,92,62,4)
     node('vcc',450,14,-72,2,'VCC')
     wire(feed,'feedLeft'+(stage-1),450,92,L,92);wire(feed,stage===3?'feedRight2':'r1_14',450,92,H,92)
     C(stage===2?6:9,62,92,L,92,0,-22)
     node(input,62,92,0,-42)
     node(feed,450,92,0,25,'F'+(stage-1))
     if(stage===3){C(10,786,92,786,174,59,4);wire(feed,'c1_10',H,92,786,92);ground(786,174)}
     if(stage===2){ // C6 is the first stage's trigger.
       text(65,127,'主振荡输入','muted')
     }
     R(r,L,92,L,168,-59,5);R(r+3,H,92,H,168,stage===3?-57:59,5)
     R(r+1,L,168,A,168,0,-15);R(r+2,H,168,B,168,0,-15)
     wire(ca,'c1_'+c,L,168,L,Y);wire(cb,'c1_'+(c+1),H,168,H,Y)
     wire(bb,'r1_'+(r+1),A,168,A,Y);wire(ba,'r1_'+(r+2),B,168,B,Y)
     join(L,168);join(H,168)
   }else{
     const top=stage===7?'reg':'tap0'
     R(r,L,68,L,Y,-56,4)
     R(r+1,A,68,A,Y,55,4)
     R(stage===7?4:7,B,68,B,Y,56,4)
     R(stage===7?3:8,H,68,H,Y,56,4)
     node('reg',L,68,0,-26,'REG')
     node(top,A,68,0,-26,stage===7?'REG':'键链')
     node(stage===7?'vr':'trim',B,68,0,-26,stage===7?'VR':'调音')
     node(stage===7?'reg':'vr',H,68,0,-26,stage===7?'REG':'VR')
     if(stage===7){
       wire('reg','r1_2',L,68,A,68)
       wire('reg','r1_3',L,68,L,12);wire('reg','r1_3',L,12,H,12);wire('reg','r1_3',H,12,H,68)
     }
   }
   C(c,L,Y,A,Y,0,-15)
   if(div)C(c+1,H,Y,B,Y,0,-15)
   else C(c+1,B,Y,H,Y,0,-15)
   for(const x of [L,A,B,H])join(x,Y)
   const id='base'+q,j='base'+(q+1)
   track(bb,j,'M362 220L638 310')
   track(ba,id,'M538 220L465 244Q454 235 448 250L262 310')
   wire(ca,'q'+q,L,Y,L,248);wire(cb,'q'+(q+1),H,Y,H,248)
   transistor(q,L,310,1);transistor(q+1,H,310,-1)
   node(ca,L,Y,-84,0);node(cb,H,Y,84,0)
   node(bb,A,Y,-33,24);node(ba,B,Y,33,24)
   ground(L,372);ground(H,372)
   text(450,350,div?'双稳态分频':'交叉耦合振荡','subhead')
   text(450,375,stage===1?'C4 → 1C6 → 一级分频':stage===7?'B1 ← 1R4 ← VR':stage===2?'C5 → K1 a　 ·　C6 → 1C9':'C8 → K1 c','muted')
 }
 if(stage===5){
   // BG9 driver, complementary followers and AC-coupled speaker.
   transistor(9,214,274,-1)
   wire('b9','base9',80,274,154,274)
   node('b9',80,274,0,-32,'B9')
   text(80,308,'来自 1R22','muted')
   ground(214,336)
   wire('drive','q9',214,97,214,212)
   wire('drive','drivePair',214,97,393,97)
   wire('drive','base10',393,97,445,97)
   wire('drive','base11',393,97,393,296)
   wire('drive','base11',393,296,445,296)
   join(393,97)
   node('drive',393,197,-80,0,'驱动')
   transistor(10,505,97,-1);transistor(11,505,296,-1,-1)
   ground(505,358)
   wire('out','q10',505,159,505,197,2)
   wire('out','q11',505,234,505,197,2)
   node('out',505,197,51,-36,'OUT')
   C(13,505,197,762,197,18,-17)
   element('ry',762,35,762,197,66,5,'Y  '+val('ry'),'speaker')
   wire('vcc','q10',762,35,505,35)
   node('vcc',633,35,0,0,'VCC')
   node('speaker',762,197,68,0,'Y−')
   wire('drive','r1_23',214,97,214,14)
   R(23,214,14,390,14,0,27)
   track('speaker','r1_23','M390 14H867V165H762V197')
   join(214,97);join(505,197);join(762,197)
   text(708,293,'互补推挽输出','subhead')
   text(708,320,'扬声器端电压 = VCC − Y−','muted')
 }
 if(stage===4){
   node('c5',76,85,0,-33,'C5')
   node('c8',76,273,0,36,'C8')
   wire('c5','rk1a',76,85,182,85)
   wire('c8','rk1c',76,273,182,273)
   element('rk1a',182,85,292,179,-55,25,false,flute?'closed':'open')
   element('rk1c',182,273,292,179,-45,-16,false,flute?'open':'closed')
   text(142,66,'a   长笛');text(142,300,'c   单簧管')
   text(269,110,'K1','partname')
   join(292,179);node('k1',292,179,24,46,'K1 b')
   R(21,292,179,478,179,0,-22)
   node('top',478,179,0,-46,'TOP')
   element('rw1a',478,179,478,260,55,3,'W1  '+val('rw1a'))
   element('rw1b',478,260,478,358,55,3,'W1  '+val('rw1b'))
   ground(478,358)
   wire('w','r1_22',478,260,593,260)
   icons+=path('M491 253l-12 7 12 7')
   node('w',593,260,51,-56,'W')
   R(22,593,260,810,260,19,-22)
   node('b9',810,260,0,42,'B9')
   text(786,336,'→ BG9 基极','muted')
   text(704,81,'K1 选通分频抽头','subhead')
   text(704,108,'W1 滑臂输出至 1R22','muted')
 }
 if(stage===6){
   element('vbat',72,79,72,343,51,5,p.supply+' V','v')
   ground(72,343)
   node('battery',72,79,0,-41,'电池')
   element('rj',72,79,218,79,0,29,'J','closed')
   node('jack',218,79,0,-41,'J')
   element('rk2',218,79,362,79,0,29,'K2','closed')
   node('vcc',362,79,0,-41,'VCC')
   R(10,362,79,533,79,0,-22)
   node('reg',533,79,0,-41,'REG')
   for(let j=0;j<4;j++){
     const y=79+j*70
     element('d1_'+(j+1),533,y,533,y+70,-43,5,'D'+(j+1))
     if(j<3)node('d'+(j+1),533,y+70,-100,0,'D'+(j+1))
   }
   ground(533,359)
   wire('reg','r1_9',533,79,690,79);wire('reg','c1_5',690,79,820,79)
   join(690,79)
   R(9,690,79,690,234,-50,5);C(5,820,79,820,234,-54,5)
   wire('vr','c1_5',820,234,690,234)
   node('vr',690,234,45,33,'VR')
   text(735,303,'→ 1R4 / 1R8','muted')
   wire('reg','r1w2',533,79,533,13);wire('reg','r1w2',533,13,608,13)
   element('r1w2',608,13,807,13,0,29,'1RW2  '+val('r1w2'))
   node('trim',807,13,27,27,'调音')
   text(267,211,'四管串联稳压','subhead')
   text(267,241,'REG → 颤音、键链、主振荡','muted')
 }
 if(stage===0){
   node('reg',72,34,0,0,'REG')
   element('r1w1',122,34,306,34,0,-16,'1RW1  '+val('r1w1'))
   node('keys',306,34,60,0,'键母线')
   text(653,32,'闭合的触点接通左侧电阻链  ·  单位 V','muted')
   const tap=28-key
   for(let j=0;j<29;j++){
     const row=Math.floor(j/10),col=j%10,x=63+col*85,y=136+row*118
     const k='rkey'+(29-j),a='tap'+j
     if(!col){
       if(!row)track('keys','r1w1','M306 34H322V54H9V76H63')
       else track('keys',tap>=j?'r1w1':null,'M9 '+(y-178)+'v118H63')
       if(j)text(28,y+4,'↳','muted')
     }else wire('keys',tap>=j?'r1w1':null,x-85,y-60,x,y-60)
     element(k,x,y-60,x,y,-22,5,false,j===tap?'closed':'open')
     text(x+23,y-28,'K'+(29-j),j===tap?'partname':'muted')
     node(a,x,y,0,19,'',72)
     if(col)element('r2_'+j,x-85,y,x,y,0,-14,'R'+j)
     else if(j){
       const prev='tap'+(j-1),r='r2_'+j
       track(a,r,'M881 '+(y-118)+'v42H24v76H63')
       element(r,828,y-118,881,y-118,4,-15,'R'+j)
     }
   }
   track('tap0','r1_6','M63 136H31V68H453V33')
   text(453,22,'→ 1R6','muted')
 }
 return {parts,roads,probes,svg:wires+icons+labels+tags}
}
if(typeof module!=='undefined')module.exports=circuitSheet

