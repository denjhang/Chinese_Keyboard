import imageio_ffmpeg as ff,subprocess as s,numpy as np
from PIL import Image
def run(i,*args):return s.check_output([ff.get_ffmpeg_exe(),'-loglevel','error','-y','-i',str(i)+'.mp4',*args])
for i,t in enumerate([220,90,120,90,60,25]):
 run(i,'-ss',str(t),'-frames:v','1',f'f{i}.jpg')
 if i>1:
  x=np.frombuffer(run(i,'-ac','1','-ar','8000','-f','f32le','-'),dtype='f')
  a=abs(np.fft.rfft(x[:len(x)//2000*2000].reshape(-1,2000)*np.hanning(2000)))[:,:500]
  print(i,[(j*4,round(float(a[:,j].mean()),2)) for j in a.mean(0).argsort()[:-11:-1]])
  if i==2:
   for j in range(0,len(a),120):
    b=a[j:j+120];k=np.argmax(b.max(1)/(b.sum(1)+.01));r=b[k];print((j+k)/4,[(h*4,int(100*r[h]/r.max())) for h in r.argsort()[:-6:-1]])
