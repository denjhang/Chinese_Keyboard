from PIL import Image
import glob
im=Image.open('B.png')
im.crop((370,1430,725,1770)).save('pads.png')
a=sorted(glob.glob('实物与图纸/*.png'))
for i in [6,14,21,22,23,26,27,28,29,30,31,15]:
 im=Image.open(a[i]);im.thumbnail((550,400));im.save(f'w{i}.png')
