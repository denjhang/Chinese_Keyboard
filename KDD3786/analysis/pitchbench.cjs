const by=require('../KDD3786.json').parts,loop=require('../oscillator')
function frequency(r,div=.41,steps=8){
 const index={VS:0,DIV:1,V9:2,B12:3,B13:4,OSC:5,KEY:6,LIMIT:7,CLK1:8,G:9}
 const v=[5.99,div,8.93,1.88,5.96,5.32,1.52,.58,5.32,0]
 by.RK1.params.ohm=r
 const a=loop(by,index,v,1,1/48000,steps)
 let first,last,count=0
 for(let i=0;i<1800;i++){
 a.advance()
 if(a.edges&&i>24){
 first??=i;last=i;count++
 if(count>=28)break
 }
 }
 return count<3?0:3000*(count-1)/(last-first)
}
if(require.main===module)for(let t of [12000,16000,22000,30000]){
 by.R13.params.ohm=t
 console.log(t,[300,1000,2000,3500,4700,8000,15000,30000,50000,75000,100000].map(r=>Math.round(frequency(r))))
}
module.exports=frequency
