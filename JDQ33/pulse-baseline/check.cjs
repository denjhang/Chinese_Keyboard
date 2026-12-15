const render=require('./model'),fs=require('fs')
let csv='key,voice,ngHz,ngRMS,ltHz,ltRMS,jsHz,jsRMS,ltPct,ltRmsPct,cents,rmsPct\n'
const start=performance.now(),max=[0,0,0,0]
const rows=require('./reference.json')
const lt=fs.existsSync('lt.json')?require('./lt.json'):null
for(const [k,i,f,r] of rows){
 const [g,s]=lt?lt[k*5+i]:['','']
 const y=render(k,i,48000,.5)
 let sum=0,sq=0,e=[]
 for(let j=480;j<3120;j++){
   sum+=y[j];sq+=y[j]**2
   if(y[j-1]<0&&y[j]>=0)e.push(j)
 }
 const hz=48000*(e.length-1)/(e.at(-1)-e[0]),rms=Math.sqrt(sq/2640-(sum/2640)**2)
 const err=[lt?100*(g/f-1):0,lt?100*(s/r-1):0,1200*Math.log2(hz/f),100*(rms/r-1)].map(Math.abs)
 err.forEach((x,n)=>max[n]=Math.max(max[n],x))
 if(!lt)err[0]=err[1]=''
 csv+=[k+1,i+1,f,r,g,s,hz,rms,...err].join(',')+'\n'
}
const seconds=(performance.now()-start)/1000
fs.writeFileSync('comparison.csv',csv)
console.log(lt?max:['pending','pending',...max.slice(2)],seconds)
if(rows.length!==160||seconds>=80||!max.every((x,n)=>x<=[1,10,10,5][n]))process.exit(1)
