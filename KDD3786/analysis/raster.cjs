const fs=require('fs')
const f=fs.readFileSync('analysis/faces.bin'),a=new Float32Array(f.buffer,f.byteOffset,f.byteLength/4)
const W=3400,H=2920,pixels=Buffer.alloc(W*H*3),z=new Float32Array(W*H).fill(-Infinity)
for(let i=0;i<W*H;i++){pixels[i*3]=14;pixels[i*3+1]=24;pixels[i*3+2]=28}
for(let i=0;i<a.length;i+=12){
 const x0=a[i],y0=a[i+1],z0=a[i+2],x1=a[i+3],y1=a[i+4],z1=a[i+5],x2=a[i+6],y2=a[i+7],z2=a[i+8]
 let xlo=Math.max(0,Math.ceil(Math.min(x0,x1,x2))),xhi=Math.min(W-1,Math.floor(Math.max(x0,x1,x2)))
 let ylo=Math.max(0,Math.ceil(Math.min(y0,y1,y2))),yhi=Math.min(H-1,Math.floor(Math.max(y0,y1,y2)))
 const d=(y1-y2)*(x0-x2)+(x2-x1)*(y0-y2)
 if(Math.abs(d)<.0001)continue
 for(let y=ylo;y<=yhi;y++)for(let x=xlo;x<=xhi;x++){
 let u=((y1-y2)*(x-x2)+(x2-x1)*(y-y2))/d
 if(u<0)continue
 let v=((y2-y0)*(x-x2)+(x0-x2)*(y-y2))/d
 if(v<0||u+v>1)continue
 let depth=u*z0+v*z1+(1-u-v)*z2,j=y*W+x
 if(z[j]>=depth)continue
 z[j]=depth;pixels[j*3]=a[i+9];pixels[j*3+1]=a[i+10];pixels[j*3+2]=a[i+11]
 }
}
fs.writeFileSync('analysis/baked.rgb',pixels)
