// Offline bank = 29 x 2 independent ngspice transient analyses.
const offlineBank=spiceBank.map(row=>unpack(row))
function unpack(row){
 const pcm=new Int16Array(Uint8Array.from(atob(row.pcm),c=>c.charCodeAt(0)).buffer)
 return {...row,pcm:Float32Array.from(pcm,v=>v*row.scale)}
}
const solved=new Map()
const signature=(key,high,p,volume)=>JSON.stringify([key,high,p,volume])
const defaultsSP=JSON.stringify(spiceParams)
const spiceMode=()=>$('backend').value==='spice'
const freshSP=()=>JSON.parse(defaultsSP)
const defaultsForMode=()=>$('backend').value==='fast'?SDQ.create():freshSP()
function readSP(key,high,p,volume){
 const row=solved.get(signature(key,high,p,volume))
 if(row)return {...row,gain:1,source:'本次求解'}
 if(JSON.stringify(p)!==defaultsSP)return null
 return {...offlineBank[2*key+Number(high)],gain:volume/.4,source:'预计算 · W1 40%'}
}
function connectSP(){
 const local=location.protocol==='http:'&&location.hostname==='127.0.0.1'
 $('solveSP').hidden=!local
 $('backend').onchange=()=>{
   silence();cuts.clear();params=defaultsForMode()
   $('spInfo').hidden=!spiceMode()
   $('solveSP').hidden=!spiceMode()||!local
   $('depth').disabled=spiceMode()
   $('cut').disabled=spiceMode()
   $('solveStatus').textContent=''
   sync();update()
 }
 $('depth').disabled=true
 $('cut').disabled=true
 $('solveSP').onclick=async()=>{
   const key=held.size?Math.max(...held.values()):+$('probe').value
   const sig=signature(key,flute,params,+$('vol').value/100)
   $('solveSP').disabled=true
   $('solveStatus').textContent='正在后台计算第 '+(key+1)+' 键…'
   try{
     const r=await fetch('/solve',{method:'POST',headers:{'Content-Type':'application/json'},body:sig})
     if(!r.ok)throw Error(await r.text())
     solved.set(sig,unpack(await r.json()))
     $('solveStatus').textContent='第 '+(key+1)+' 键计算完成。保存在本页，刷新后恢复。'
     update()
   }catch(err){$('solveStatus').textContent='未生成波形。'+err.message}
   finally{$('solveSP').disabled=false}
 }
}

