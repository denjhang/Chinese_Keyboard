"""Extract independent copper contours from halftone artwork B. No electrical unions inferred across lettering."""
from PIL import Image, ImageFilter,ImageDraw
import numpy as np,json
from pathlib import Path
im=Image.open('B.png').convert('L')
def area(p):return sum(a[0]*b[1]-a[1]*b[0] for a,b in zip(p,p[1:]+p[:1]))/2
def simplify(p):
 if len(p)<3:return p
 x,y=p[0];u,v=p[-1];a,b=u-x,v-y
 d,i=max((abs(a*(k-y)-b*(j-x)),i) for i,(j,k) in enumerate(p))
 if d*d<=2.5*(a*a+b*b):return [p[0],p[-1]]
 return simplify(p[:i+1])[:-1]+simplify(p[i:])
def contours(mask):
 m=np.pad(mask,1)
 edges={}
 for y,x in zip(*np.where(m[1:,:]!=m[:-1,:])):
  x,y=int(x),int(y)
  a,b=(x-1,y),(x,y)
  if not m[y+1,x]:a,b=b,a
  edges.setdefault(a,[]).append(b)
 for y,x in zip(*np.where(m[:,1:]!=m[:,:-1])):
  x,y=int(x),int(y)
  a,b=(x,y),(x,y-1)
  if not m[y,x+1]:a,b=b,a
  edges.setdefault(a,[]).append(b)
 while edges:
  start=next(iter(edges));p=[];a=start
  while True:
   p.append(a);b=edges[a].pop()
   if not edges[a]:del edges[a]
   if b==start:break
   a=b
  if abs(area(p))<21:continue
  h=len(p)//2
  pts=simplify(p[:h+1])[:-1]+simplify(p[h:]+p[:1])[:-1]
  yield [[x*2,y*2] for x,y in pts]
result={}
for side,(x,y,w,h) in dict(M=(535,440,2050,520),R=(360,1130,2480,500)).items():
 crop=im.crop((x,y,x+w,y+h))
 g=crop.filter(ImageFilter.GaussianBlur(1.4))
 # mid gray ink band is copper, black lettering and outlines are separate
 a=np.array(g)
 mask=(a<200)
 if side=='M':mask[:68]=False
 else:mask[:8]=False;mask[:218,2160:]=False
 raw=Image.fromarray(np.uint8(mask)*255)
 out=raw.filter(ImageFilter.MinFilter(5)).filter(ImageFilter.MaxFilter(5))
 out=out.resize((w//2,h//2))
 rings=list(contours(np.array(out)>115));rings.sort(key=lambda p:-abs(area(p)))
 preview=Image.new('RGB',(w,h),'#133b30')
 d=ImageDraw.Draw(preview)
 for p in rings:d.polygon([tuple(x) for x in p],fill='#c29155' if area(p)>0 else '#133b30')
 preview.thumbnail((1240,350));preview.save('analysis/cu'+side+'.png')
 result[side]=rings;print(side,len(rings))
Path('copper.js').write_text('const copper='+json.dumps(result,separators=(',',':')))

