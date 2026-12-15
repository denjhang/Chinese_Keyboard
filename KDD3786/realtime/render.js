// Render a timeline of actual contact changes without restarting capacitor state.
function renderContacts(module,plan,events,frames,progress){
 const make=typeof makeBoard==='function'?makeBoard:require('./compile').makeBoard
 const m=make(module,plan)
 const velocity=plan.speakers?.length?new Float64Array(frames*2):null
 const samples=new Float64Array(frames*2),trace=new Float64Array(frames*2)
 const capture=plan.probe?{...plan.probe,rate:plan.setup[1],values:new Float64Array(frames*3)}:null
 const counter=capture?.fast?m.oscillatorSteps:m.acceptedSteps
 const crossings=plan.edgeMode?[]:null
 let pos=0,event=0
 while(pos<frames){
  while(event<events.length&&events[event][0]<=pos){
   const action=events[event++][1]
   if(Array.isArray(action)){
    for(const row of action)if(!m.controlG(...row))throw Error('录制控制器端子不匹配')
   }else m.press(action)
  }
  const length=Math.min(capture||crossings?1:512,frames-pos,(events[event]?.[0]??frames)-pos)
  const before=capture?counter():0
  const ptr=m.render(length)
  if(!ptr)throw Error('电路未收敛 · 第 '+pos+' 帧附近')
  samples.set(new Float64Array(m.memory.buffer,ptr,length*2),2*pos)
  if(velocity)velocity.set(new Float64Array(m.memory.buffer,m.cones(),length*2),2*pos)
  trace.set(new Float64Array(m.memory.buffer,m.probes(),length*2),2*pos)
  if(crossings)for(let i=0;i<m.edgeCount();i++)crossings.push(pos/plan.setup[1]+m.edgeOffset(i))
  if(capture){
   const {values,fast,slot,junction,pin}=capture
   for(let j=0;j<2;j++)values[3*pos+j]=pin===undefined?
    m.capacitorProbe(fast,slot,j):m.transistorProbe(fast,junction,slot,pin,j)
   values[3*pos+2]=(counter()-before)>>>0
   if(!Number.isFinite(values[3*pos]+values[3*pos+1])||!values[3*pos+2])throw Error('器件探针读数异常')
  }
  pos+=length
  if((!capture&&!crossings)||pos%512===0||pos===frames)progress?.(pos/frames)
 }
 const pulse=plan.pulse?{seconds:m.pulseMetric(0),rms:Math.sqrt(m.pulseMetric(2)/m.pulseMetric(0)),peak:m.pulseMetric(3),steps:m.acceptedSteps()}:null
 if(crossings&&crossings.length!==m.edges())throw Error('CLK1 边沿计数不一致')
 return {samples,trace,velocity,peak:m.residual(),edges:m.edges(),capture,pulse,crossings}
}
// Baffled piston, low ka far-field approximation at one metre on axis.
// The scale is nominal Pa. Keep the diaphragm velocity separate from voltage.
function radiatedPressure(velocity,plan,previous=[0,0]){
 const result=new Float64Array(velocity.length)
 const gain=1.2*plan.setup[1]/(2*Math.PI)
 for(let k=0;k<result.length;k++){
  result[k]=gain*plan.speakers[k%2][8]*(velocity[k]-(k<2?previous[k]:velocity[k-2]))
 }
 if(velocity.length>=2){previous[0]=velocity[velocity.length-2];previous[1]=velocity[velocity.length-1]}
 return result
}
function encodeStereo(samples,rate,minScale=2){
 let peak=0
 for(const s of samples){if(!Number.isFinite(s))throw Error('无效电压');peak=Math.max(peak,Math.abs(s))}
 const scale=Math.max(peak,minScale)
 const output=new ArrayBuffer(44+samples.length*2),v=new DataView(output)
 function tag(i,str){for(let k=0;k<str.length;k++)v.setUint8(i+k,str.charCodeAt(k))}
 function u32(i,x){v.setUint32(i,x,true)}
 function u16(i,x){v.setUint16(i,x,true)}
 tag(0,'RIFF');u32(4,output.byteLength-8);tag(8,'WAVEfmt ');u32(16,16)
 u16(20,1);u16(22,2);u32(24,rate);u32(28,rate*4);u16(32,4);u16(34,16)
 tag(36,'data');u32(40,output.byteLength-44)
 for(let k=0;k<samples.length;k++)v.setInt16(44+k*2,Math.round(32767*samples[k]/scale),true)
 return {output,scale}
}
// Each input is the estimated pressure of one baffled driver at 1 m.
// Microphones are parallel to the driver line. Distances in metres.
function microphonePair(pressure,rate,{span,offset,distance,width,sourceHeight=0,micHeight=0,reflection=0}){
 if(![sourceHeight,micHeight,reflection].every(Number.isFinite)||Math.min(sourceHeight,micHeight,reflection)<0||
    Math.max(sourceHeight,micHeight)>10||reflection>1)throw Error('请检查离面高度和反射系数')
 if(![span,offset,distance,width,rate].every(Number.isFinite)||span<=0||distance<.1||width<0||
    Math.max(span,Math.abs(offset),distance,width)>10||rate<8000||rate>192000||pressure.length%2)throw Error('请检查话筒几何参数')
 const paths=[]
 for(let mic=0;mic<2;mic++)for(let driver=0;driver<2;driver++){
  const x=offset+(mic-.5)*width-(driver-.5)*span
  const r=Math.hypot(distance,x,micHeight-sourceHeight),delay=r*rate/343
  paths.push({mic,driver,r,delay})
  if(reflection){
   const image=Math.hypot(distance,x,micHeight+sourceHeight)
   paths.push({mic,driver,r:image,delay:image*rate/343,reflection})
  }
 }
 const tail=2+Math.ceil(Math.max(...paths.map(p=>p.delay)))
 const samples=new Float64Array(pressure.length+2*tail)
 for(const {mic,driver,r,delay,reflection:gainFactor=1} of paths){
  const n=Math.floor(delay),f=delay-n
  // Third-order Lagrange delay. Sum of the four weights is one.
  const taps=[-f*(1-f)*(2-f)/6,(1+f)*(1-f)*(2-f)/2,(1+f)*f*(2-f)/2,-(1+f)*f*(1-f)/6]
  for(let k=0;k<4;k++){
   const gain=gainFactor*taps[k]/r,shift=2*(n+k-1)+mic
   for(let j=0;j<pressure.length;j+=2)samples[j+shift]+=gain*pressure[j+driver]
  }
 }
 return {samples,paths}
}
if(typeof module!=='undefined')module.exports={renderContacts,encodeStereo,radiatedPressure,microphonePair}
