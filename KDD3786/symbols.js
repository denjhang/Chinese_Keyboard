// Logical schematic view built wholly from the pin list, independent of the artwork.
function netSheet(parts,part,net,moduleView=false){
 const devices=parts.filter(p=>moduleView?p.block===part.block:p.nets.includes(net))
 const columns=Math.max(1,Math.ceil(Math.sqrt(devices.length*1.15))),rows=Math.ceil(devices.length/columns)
 const w=columns*470+110,h=rows*375+130
 const f=Math.min(2440/w,1880/h),ox=(2460-f*w)/2,oy=(1940-f*h)/2
 const line=(d,c='#a7e6de',s=2)=>'<path d="'+d+'" fill="none" stroke="'+c+'" stroke-width="'+s+'" stroke-linejoin="round"/>'
 const label=(x,y,t,size=14,color='#e3f0f5')=>'<text text-anchor="middle" fill="'+color+'" x="'+x+'" y="'+y+'" font-size="'+size+'">'+t+'</text>'
 const dot=(x,y,r=4,c='#55d6bf')=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+c+'"/>'
 const box=(x,y,w,h,fill='#152c39',stroke='#608597')=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" fill="'+fill+'" stroke="'+stroke+'" stroke-width="2" rx="4"/>'
 function symbol(p){
 let t=p.id[0],out=''
 if(p.nets.length===2){
 out+=line('M-122 0H-31M31 0H122')
 if(t==='R')out+=box(-31,-10,62,20)
 else if(t==='C')out+=line('M-31 0H-7M7 0H31M-7 -22V22M7 -22V22',undefined,4)+(p.value.endsWith('u')?label(-24,-12,'+'):'' )
 else if(t==='D'||p.id.startsWith('LED'))out+=line('M-31 0H-17V-18L16 0L-17 18V0M16 -18V18M16 0H31')+ (t==='L'?line('M0 -21l14 -14m-6 0h6v6 M15 -21l14 -14m-6 0h6v6'):'')
 else if(p.id.startsWith('SP'))out+=line('M-31 0h12v-16h10l25 -15v62l-25 -15h-10V0M-9 -16v32M16 0h15')
 else if(t==='B')out+=line('M-31 0H-5M5 0H31M-5 -24V24M5 -12V12')+label(-17,-19,'+')
 else if(t==='T')out+=line('M-31 0H-21q5 -20 10 0t10 0t10 0t10 0H31M-22 15H22M-22 20H22')
 else if(t==='S'||t==='K')out+=line('M-31 0L20 -22')+dot(-31,0)+dot(31,0)
 else out+=box(-31,-20,62,40)+label(0,5,p.id)
 }else if(t==='Q'){
 out+=line('M-122 0H-14M-14 -28V28M-14 -13L28 -45H122M-14 13L28 45H122',undefined,3)
 out+=p.value==='9012'?line('M0 39L-4 21L14 21',undefined,3):line('M7 45L24 42L20 26',undefined,3)
 out+='<circle r="49" fill="none" stroke="#6e9caa" stroke-width="2"/>'
 }else if(t==='W'){
 out+=box(-31,-10,62,20)+line('M-122 0H-31M31 0H122M0 65V11m-8 10l8 -10l8 10')
 }else{
 out+=box(-53,-94,106,188,'#203747')+label(0,5,p.id,13)
 }
 return out
 }
 let out='<rect width="2460" height="1940" fill="#09151f"/><g transform="translate('+ox+' '+oy+') scale('+f+')">'
 out+=label(w/2,35,(moduleView?part.block+'   /   ':'')+net+'   ·   '+devices.length+' 个器件   /   同名端口电气相连',21)
 out+=line('M24 65V'+(65+375*(rows-1)),'#42d6bc',4)
 for(let row=0;row<rows;row++)out+=line('M24 '+(65+375*row)+'h'+(w-55),'#42d6bc',4)
 let focus
 for(let [i,p] of devices.entries()){
 let x=284+i%columns*470,y=242+Math.floor(i/columns)*375
 if(p===part)focus=[ox+f*x,oy+f*y]
 let id=p.id,t=id[0],active=p===part
 out+='<g transform="translate('+x+' '+y+')" data-id="'+id+'">'+box(-214,-157,426,320,active?'#303336':'#102432',active?'#ffb558':'#294858')+label(0,-123,id+' · '+p.value,19)+symbol(p)
 for(let [j,s] of p.nets.entries()){
 let a,b,start,title=j+1
 if(p.nets.length===2){a=j?122:-122;b=0}
 else if(t==='Q'){[a,b]=[[122,-45],[-122,0],[122,45]][j];title='CBE'[j]}
 else if(t==='W'){[a,b]=[[-122,0],[0,65],[122,0]][j];title=['1','W','2'][j]}
 else{
 const roles={IC1:'CKA ENA A1 A2 A3 A4 RSTA VSS CKB ENB B1 B2 B3 B4 RSTB VDD',IC2:'1A 1Y 2A 2Y 3A 3Y VSS 4Y 4A 5Y 5A 6Y 6A VDD',IC3:'Q5 Q1 Q0 Q2 Q6 Q7 Q3 VSS Q8 Q4 Q9 CO INH CLK RST VDD'}
 let half=Math.ceil(p.nets.length/2)
 a=j<half?-122:122;b=(j<half?j:p.nets.length-1-j)*22-(half-1)*11
 if(roles[id])out+=label(Math.sign(a)*32,b+4,roles[id].split(' ')[j],10)
 out+=line('M'+(Math.sign(a)*53)+' '+b+'H'+a)
 }
 let end=a?Math.sign(a)*166:0
 out+='<g data-net="'+s+'">'
 if(s===net){
 let rail=a<0?-203:203
 out+=line('M'+a+' '+b+'V'+(b-9)+'H'+rail+'V-177','#42d6bc',2.4)+dot(rail,-177,4)
 }
 out+=line('M'+a+' '+b+(a?'h'+Math.sign(a)*12:'v12'))+dot(a,b,4,s===net?'#ffb558':'#9ad6db')+label(a-Math.sign(a)*12,b-5,title,11)
 out+=box(end-32,b+(a?-8:12),64,17,s===net?'#16645b':'#1f3a49')+label(end,b+(a?5:25),s,12,s===net?'white':'#b3e2ec')+'</g>'
 }
 out+=label(0,142,p.block,14,'#91afc1')+'</g>'
 }
 return {svg:out+'</g>',focus,scale:f}
}
