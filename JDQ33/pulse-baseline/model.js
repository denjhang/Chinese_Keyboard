function render(k,i,sr,duration){
 const [d,r,c]=(typeof module==='undefined'?voices:require('./params'))[i],f=440*2**((k-16)/12)
 const y=new Float32Array(Math.round(sr*duration))
 const a=1-Math.exp(-1/(4*sr*r*c*1e-12))
 let v=-.6
 for(let j=0;j<y.length;j++){
   for(let h=0;h<4;h++)v+=a*(((4*j+h)*f/(4*sr)%1<d?.6:-.6)-v)
   y[j]=v
 }
 return y
}
if(typeof module!='undefined'){
 module.exports=render
}
