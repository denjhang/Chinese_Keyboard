from PIL import Image
import glob
for i,f in enumerate(sorted(glob.glob('实物与图纸/*.png'))):
 if i in (10,18,24,13,12,19,20):
  im=Image.open(f);im.thumbnail((1120,850));im.save('analysis/id%d.jpg'%i)
