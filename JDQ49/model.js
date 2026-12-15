// CZ1 B1–B5, key offsets from C2. Order follows the resistor strings.
const banks=[[48,47,39,38,30,29,28,21,20,19],[46,45,37,36,27,26,18,17,16],
 [44,43,35,34,25,24,15,14],[42,41,40,33,32,31,23,22,13,12],
 [11,10,9,8,7,6,5,4,3,2,1,0]]
const tones=['风琴','双簧管','电子','笛与单簧管']
const note=k=>['C','C♯','D','D♯','E','F','F♯','G','G♯','A','A♯','B'][k%12]+(2+Math.floor(k/12))
function params(k,m,trim=[]){
 const g=banks.findIndex(a=>a.includes(k)),a=banks[g],x=(k-a.at(-1))/(a[0]-a.at(-1))
 const cents=(trim[g*2]||0)*(.2+.8*x)+(trim[g*2+1]||0)*(1-.8*x)
 const f=440*2**((k-33+cents/100)/12)
 const [d,r]=[[.5,33000],[.25,15000],[.125,6800],[.5,82000]][m]
 return {g,f,d,r}
}
function deck(k){
 let s='JDQ49 equivalent / '+k+'\n'
 for(let m=0;m<4;m++){
  const {f,d,r}=params(k,m)
  s+='V'+m+' a'+m+' 0 PULSE(-1 1 0 1u 1u '+(d/f-1e-6)+' '+1/f+')\n'+
   'R'+m+' a'+m+' b'+m+' '+r+'\nC'+m+' b'+m+' 0 2.2n\nE'+m+' c'+m+' 0 b'+m+' 0 1\n'+
   'Cout'+m+' c'+m+' y'+m+' 2200u\nRL'+m+' y'+m+' 0 8\n'
 }
 return s+'Vref vcc 0 0\nRref speaker 0 8\n.tran 8u 200m 0 8u\n.end\n'
}
function voice(mod,rate,k,m,trim){
 const {f,d,r}=params(k,m,trim),os=4
 const make=parts=>new RetroVoice(mod,{nodes:2,os,parts:[['V',0,-1,0],...parts]},rate).e
 const b=make([['R',0,1,r],['C',1,-1,2.2e-9]]),y=make([['C',0,1,.0022],['R',1,-1,8]])
 let phase=0
 return speed=>{
  let sum=0
  for(let i=0;i<os;i++){
   b.setSource(0,phase<d?1:-1)
   y.setSource(0,b.advance(1))
   sum+=y.advance(1)
   phase=(phase+f*speed/(rate*os))%1
  }
  return sum/os
 }
}
if(typeof module!=='undefined'){
 global.RetroVoice=require('../engine/runtime.js')
 module.exports={params,voice,deck,banks}
}
