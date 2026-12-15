const banks=[[48,40,39,38,32,31,30,29,23,22,21],[47,46,45,37,36,28,27,26,20],[44,43,42,41,35,34,33,25,24,19],Array.from({length:19},(_,i)=>18-i)]
const tones=['风琴','双簧管','电子','笛与单簧管']
const note=k=>['C','C♯','D','D♯','E','F','F♯','G','G♯','A','A♯','B'][k%12]+(2+Math.floor(k/12))
function params(k,m,trim=[]){
 const g=banks.findIndex(a=>a.includes(k)),a=banks[g],x=(k-a.at(-1))/(a[0]-a.at(-1))
 const cents=(trim[g*2]||0)*(.2+.8*x)+(trim[g*2+1]||0)*(1-.8*x)
 return {g,f:440*2**((k-33+cents/100)/12)}
}
if(typeof module!=='undefined'){
 global.RetroVoice=require('../engine/runtime.js')
 module.exports={params,banks}
}
