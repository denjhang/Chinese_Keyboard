// Preserve channel balance. One constant gain for both channels, no per-note normalization.
function speakerTrack(result,data){
 const {names,samples,dt}=result
 const channels=['SP2','SP1'].map(id=>{
 const [a,b]=data.parts[id].nets.map(n=>names.indexOf(n))
 if(a<0||b<0)throw Error('找不到扬声器端子 '+id)
 return Float64Array.from(samples,row=>row[a]-row[b])
 })
 const rate=Math.round(1/dt),frames=samples.length
 const peak=channels.map(x=>x.reduce((m,v)=>Math.max(m,Math.abs(v)),0))
 const scale=Math.max(2,...peak)
 const wav=new ArrayBuffer(44+frames*4),view=new DataView(wav)
 const tag=(i,s)=>[...s].forEach((c,j)=>view.setUint8(i+j,c.charCodeAt(0)))
 const word=(i,x)=>view.setUint16(i,x,true),long=(i,x)=>view.setUint32(i,x,true)
 tag(0,'RIFF');long(4,wav.byteLength-8);tag(8,'WAVE');tag(12,'fmt ');long(16,16)
 word(20,1);word(22,2);long(24,rate);long(28,rate*4);word(32,4);word(34,16)
 tag(36,'data');long(40,frames*4)
 for(let i=0;i<frames;i++)for(let c=0;c<2;c++){
 const value=channels[c][i]
 if(!Number.isFinite(value))throw Error('扬声器电压无效')
 view.setInt16(44+4*i+2*c,Math.round(32767*value/scale),true)
 }
 return {wav,scale,peak,channels,rate}
}
if(typeof module!=='undefined')module.exports=speakerTrack
