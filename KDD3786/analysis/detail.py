import imageio_ffmpeg as ff,subprocess as s
from PIL import Image
for i,t in [(0,247),(0,50),(3,10),(3,100),(3,210),(3,320)]:
 s.run([ff.get_ffmpeg_exe(),'-loglevel','error','-ss',str(t),'-i',str(i)+'.mp4','-frames:v','1',f'p{t}.png'])
for i in range(6):
 im=Image.open(str(i)+'.jpg');im.thumbnail((600,345));im.save('c%d.jpg'%i)
