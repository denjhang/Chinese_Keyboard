const f=require('../transient'),d=require('../KDD3786.json')
for(let rate of [48000,96000,192000]){
 const a=f(d,{key:21,ms:32,rate,mode:1,W1:85,W2:85,W3:45,W4:0,style:5})
 const rows=a.samples.slice(Math.round(rate*.008))
 let values={}
 for(let k of ['V9','F1','T1','LP','MELODY','RINPUT','RIN','RHI','ROUT','RSP','LSP']){
 let x=rows.map(r=>k.endsWith('SP')?r[a.names.indexOf('V9')]-r[a.names.indexOf(k)]:r[a.names.indexOf(k)])
 const mean=x.reduce((n,y)=>n+y,0)/x.length
 values[k]=Math.sqrt(x.reduce((n,y)=>n+(y-mean)**2,0)/x.length).toFixed(5)
 }
 console.log(rate,values)
}
