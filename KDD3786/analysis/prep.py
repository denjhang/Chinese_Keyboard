from PIL import Image,ImageDraw
import glob,pypdfium2 as p,json
a=sorted(glob.glob('实物与图纸/*.png'))
open('photos.js','w',encoding='utf8').write('const photos='+json.dumps(a))
for i,f in enumerate(a): print(i,f)
for l,f in zip('AB',sorted(glob.glob('实物与图纸/*.pdf'))):
 page=p.PdfDocument(f)[0]; im=page.render(scale=3200/page.get_width()).to_pil();im.save(l+'.png');im.thumbnail((1500,1500));im.save(l+'s.png')
out=Image.new('RGB',(1100,9*155))
for i,f in enumerate(a):
 im=Image.open(f);im.thumbnail((270,135));x=i%4*275;y=i//4*155;out.paste(im,(x,y));ImageDraw.Draw(out).text((x,y+134),str(i))
out.save('sheet.jpg')
