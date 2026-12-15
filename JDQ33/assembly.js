function build33({part,layer}){
 const chassis=layer(-5),pcb=layer(.5),panel=layer(4),keys=layer(-2.5)
 const box=(g,color,x,y,z,a,b,c,label,info)=>part(g,'box',color,[x,y,z],[a,b,c],label?{label,info}:null)
 const disc=(g,color,x,y,z,r,h,label,info)=>part(g,'disc',color,[x,y,z],[r,h],label?{label,info}:null)
 box(chassis,0x64301c,0,-.84,0,12,.38,4.55,'底壳','外形参考说明书 490 × 186 × 80 mm')
 box(pcb,0x235841,1,-.5,0,9.2,.13,3.8,'音源板','按功能分区示意，位置为估计')
 disc(pcb,0x332725,-4.7,-.2,.62,1.05,.5,'扬声器','8 Ω 假设负载')
 disc(pcb,0x151719,-4.7,.1,.62,.41,.16)
 for(let j=1;j<=16;j++){
   const x=-3.04+((j-1)%8)*1.1,z=j<=8?-1.18:-.15
   disc(pcb,0x152126,x,-.13,z,.21,.56,'BG'+j,
   j<=2?'低频振荡器，独立长时网表':j<=4?'主振荡器':j<=10?'第 '+Math.ceil((j-4)/2)+' 级二分频':j===11?'伴音控制，示意':j<=15?'放大与推挽输出':'稳压级，按 8 V 等效')
   disc(pcb,0xc7b598,x+.37,-.17,z,.1,.45)
 }
 for(let j=1;j<=31;j++){
   const x=5.12-j*.269
   box(pcb,0xeac288,x,-.3,1.1,.14,.16,.83,'3R'+j,params33.ladder[j-1]+' Ω · 键盘串联电阻')
   box(pcb,0x8c4130,x,-.209,1.12,.14,.02,.1)
 }
 box(panel,0xc55519,0,.49,-1.22,12,.9,2)
 box(panel,0xe6761a,-4.78,.29,1,2.44,.73,2.46)
 for(let j=0;j<13;j++)box(panel,0x81411c,-4.78,.66,.12+j*.14,1.9,.02,.047)
 for(let j=0;j<3;j++)disc(panel,0x38271b,[-3.3,2.5,3.62][j],1.1,-1.18,.34,.4,['音量','强度','速度'][j],'控制旋钮')
 for(let j=0;j<8;j++)box(panel,0xe4d7c7,-2.4+j*.61+(j>4?.4:0)+(j>5?2.8:0),1.13,-1.2,.16,.4,.19)
 const bassKey=box(keys,0xe2d8c9,-3.27,.22,1,.44,.44,2.33,'伴音键','按住接通 3R32，松开断开')
 box(pcb,0xe2b279,-3.15,-.3,1.1,.14,.16,.83,'3R32','12 kΩ · 伴音触点')
 const rhythm=layer(-1)
 box(rhythm,0x41705a,-4.7,-.36,-1.12,2.15,.15,1.32,'节拍板','2BG1–16 节拍、鼓与拨弦')
 for(let n=0;n<16;n++)disc(rhythm,0x162721,-5.53+.24*(n%8),-.12,-1.39+.5*Math.floor(n/8),.098,.32,'2BG'+(n+1),['时钟','时钟','二分频','二分频','四分频','四分频','复位','稳压','重拍','重拍','反相','弱拍','弱拍','鼓','低八度拨弦','拨弦'][n])
 const moving=[]
 let w=0
 for(let k=0;k<32;k++){
   const black=[1,3,6,8,10].includes((k+5)%12)
   const obj=box(keys,black?0x211e1a:0xfff7e6,-3+(w+(black?0:.5))*.466,black?.59:.22,black?.52:1,black?.275:.455,black?.36:.44,black?1.42:2.33,'琴键 '+(k+1),'第 '+(k+1)+' 个旋律键')
   moving.push([obj,obj.position.y]);if(!black)w++
 }
 return ()=>{bassKey.position.y=bassDown?.09:.22;moving.forEach(([o,y],k)=>o.position.y=y-(current===k?.13:0))}
}
