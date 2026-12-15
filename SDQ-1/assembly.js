// Relative dimensions from video. Schematic order, no assumed PCB tracks.
let studio
const keyMeshes=[]
function showAssembly(){
 if(studio){studio.draw();return}
 if(!window.THREE||!window.WebGLRenderingContext){$('inspect').textContent='请启用 WebGL 以查看装配。';return}
 try{studio=assemblyViewer($('viewport'),({layer,part})=>{
   const shell=layer(2.65),pcb=layer(0),tray=layer(-2.25),bed=layer(-1.15)
   const box=(g,c,x,y,z,a,b,d,info)=>part(g,'box',c,[x,y,z],[a,b,d],info)
   const cyl=(g,c,x,y,z,a,b,info)=>part(g,'cylinder',c,[x,y,z],[a,b],info)
   const blue=0x167cc1
   const body={label:'琴壳 · 外轮廓按演示视频估算'}
   box(tray,0x074172,0,-.55,0,12,.34,6.3,body)
   box(shell,blue,0,.77,-1.35,12,.26,3.55,body)
   box(shell,0x0a5596,0,.43,.27,12,.56,.26,body)
   box(shell,blue,-5.34,.31,1.7,1.32,.18,2.78,body)
   box(shell,blue,5.86,.31,1.7,.28,.18,2.78,body)
   for(let i=0;i<14;i++)box(shell,0x094d85,-3.3,.91,-2.6+i*.16,2.4,.025,.055,body)
   const badge=box(shell,0xe6ca89,1.85,.92,-1,2.3,.04,.38,body)
   const plate=document.createElement('canvas')
   plate.width=512;plate.height=84
   const ink=plate.getContext('2d')
   ink.fillStyle='#ffe7ad';ink.fillRect(0,0,512,84)
   ink.fillStyle='#20344a';ink.font='bold 46px sans-serif';ink.fillText('佳 莺    S D Q - 1',45,60)
   badge.material.map=new THREE.CanvasTexture(plate)
   badge.material.color.setHex(0xffffff)
   cyl(shell,0x20232a,-5.35,.59,1,.32,.38,{label:'W1 · 音量电位器',stage:4})
   for(let j=0;j<2;j++)box(shell,0xe4cb95,-5.35,.47,1.9+j*.6,.48,.15,.22,{label:j?'K2 · 电源':'K1 · 音色',stage:j?6:4})
   const speaker={label:'Y · 8 Ω 扬声器',stage:5}
   cyl(pcb,0x343535,-4.15,.04,-1.4,1.35,.36,speaker)
   cyl(pcb,0x171c20,-4.15,.25,-1.4,1.17,.12,speaker)
   cyl(pcb,0x595958,-4.15,.36,-1.4,.44,.16,speaker)
   box(pcb,0x226e55,1.55,-.04,-1.4,8,.13,2.8,{label:'主板 · 按功能分组展示，实物布局未知'})
   const stage=i=>i<3?7:i<5?1:i<7?2:i<9?3:5
   for(let i=1;i<=11;i++){
     const x=-2.35+i*.67
     cyl(pcb,0x222125,x,.27,-1.68,.195,.5,{label:'BG'+i,stage:stage(i)})
   }
   for(let i=1;i<=13;i++)cyl(pcb,0x377fc5,-2.42+i*.57,.22,-.62,.146,.38,{label:'1C'+i,id:'c'+i,stage:i<3?7:i<6?1:i<9?2:i<13?3:5})
   for(let i=1;i<=23;i++)box(pcb,0xddaf75,-2.5+i*.33,.14,-2.38,.13,.16,.49,{label:'1R'+i,id:'r'+i,stage:i<5?7:i<10?1:i===10?6:i<16?2:i<21?3:i<23?4:5})
   for(let i=1;i<=4;i++)box(pcb,0x29272a,3.5+i*.39,.15,-1.19,.25,.16,.11,{label:'1D'+i,id:'d'+i,stage:6})
   for(let i=1;i<=28;i++)box(tray,0xc9a767,5.77-i*.364,-.26,1,.19,.13,.44,{label:'2R'+i,ladder:i-1,stage:0})
   let w=0
   for(let i=0;i<29;i++){
     const dark=names[(55+i)%12].includes('♯')
     const mesh=box(bed,dark?0x18191e:0xefe6d6,-4.64+(w+(dark?0:.5))*.607,dark?.245:.025,dark?1.13:1.67,dark?.35:.585,.21,dark?1.46:2.6,{label:keyName(i)+' 键',key:i,stage:0})
     if(!dark)w++
     keyMeshes.push(mesh)
   }
   return ()=>{
     shell.position.z=-shell.position.y*1.25
     bed.position.z=-bed.position.y
     keyMeshes.forEach((mesh,i)=>mesh.material.color.setHex(keys[i].classList.contains('down')?0xe5ad55:names[(55+i)%12].includes('♯')?0x18191e:0xefe6d6))
   }
 },info=>{
   if(info.stage!==undefined)selectStage(info.stage)
   if(info.ladder!==undefined){$('res').value=info.ladder;sync();update()}
   if(info.key!==undefined){
     $('probe').value=info.key;press('3d',info.key)
     clearTimeout(showAssembly.release);showAssembly.release=setTimeout(()=>{held.delete('3d');update()},500)
   }
   $('inspect').textContent=[info.label,info.id?$(info.id).parentElement.textContent.split('·').pop().trim().replace(/^/, $(info.id).value+' '):'',info.ladder!==undefined?params.ladder[info.ladder]+' Ω':'',stages[info.stage]?.[0]].filter(Boolean).join('　/　')
 })
 }catch(err){$('inspect').textContent='WebGL 初始化失败，仍可使用演奏和电路工作台。';console.warn(err);return}
 $('spread').oninput=()=>studio.set(+$('spread').value/100)
 $('home3d').onclick=()=>studio.reset()
 $('link3d').onclick=()=>all('nav button')[1].click()
}

