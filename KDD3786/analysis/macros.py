from PIL import Image
import glob
a=sorted(glob.glob("实物与图纸/*.png"))
for i,p in [(27,(80,110,220,200)),(28,(126,163,266,263)),(21,(0,145,80,231)),(31,(45,200,165,340)),(23,(0,150,116,270)),(29,(30,168,110,277)),(30,(33,180,155,274))]:
 im=Image.open(a[i]);print(i,a[i],im.size);im.crop(tuple(int(x*im.height/400) for x in p)).resize(((p[2]-p[0])*4,(p[3]-p[1])*4)).save(f'analysis/macro{i}.png')
