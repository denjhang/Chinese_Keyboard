from assembly import *
from PIL import Image,ImageFilter
import numpy as np
im=Image.open('B.png').convert('L')
for b,x,y in [('M',535,440),('R',360,1130)]:
 a=np.array(im.filter(ImageFilter.GaussianBlur(2.8)))
 bad=[]
 for p in parts.values():
  if p['board']!=b:continue
  for j,(u,v) in enumerate(p['pads']):
   region=a[y+v-8:y+v+9,x+u-8:x+u+9]
   if region.min()>112:bad.append((p['id'],j))
 print(b,len(bad),bad)
print('Estimates',sum('估位' in p['placement'] for p in parts.values()))

