from PIL import Image,ImageDraw
import imageio_ffmpeg as ff,subprocess as s,io
for i,d in enumerate([796,636,525,343,126,50]):
 step=max(2,d//24)
 raw=s.check_output([ff.get_ffmpeg_exe(),'-loglevel','error','-i',str(i)+'.mp4','-vf',f'fps=1/{step},scale=300:168','-f','rawvideo','-pix_fmt','rgb24','-'])
 n=300*168*3
 im=Image.new('RGB',(1200,168*7))
 for j in range(len(raw)//n):
  x=j%4*300;y=j//4*168
  im.paste(Image.frombytes('RGB',(300,168),raw[j*n:j*n+n]),(x,y));ImageDraw.Draw(im).text((x,y),str((j+.5)*step),fill='yellow',stroke_width=2,stroke_fill='black')
 im.save('s%d.jpg'%i)
