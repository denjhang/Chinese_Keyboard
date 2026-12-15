// Engineering estimate only. Fit decreasing branch of the actual discrete oscillator.
// SK21 corresponds to the white E key visible at BV1TXvYBfExc 250.37 s.
// Use 161.2 Hz at divider output F1. No frequency correction at rendering time.
const fs=require('fs'),frequency=require('./pitchbench.cjs')
let previous=0,table=[]
for(let i=1;i<=37;i++){
 const target=161.2*2**((21-i)/12)
 let lo=10000,hi=170000
 for(let k=0;k<13;k++){
 const r=(lo+hi)/2
 if(frequency(r,.41,16)>target)lo=r;else hi=r
 }
 const total=Math.round((lo+hi)/2)
 if(total<=previous)throw Error('non-monotonic tap '+i)
 table.push({key:i,target,total,ohm:total-previous})
 previous=total
}
fs.writeFileSync('ladder.json',JSON.stringify(table,null,1))
console.log(table.filter(a=>[1,16,21,37].includes(a.key)))
