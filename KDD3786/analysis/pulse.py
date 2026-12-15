import imageio_ffmpeg as ff,subprocess as s,numpy as np
from PIL import Image
F=ff.get_ffmpeg_exe()
raw=s.check_output([F,'-loglevel','error','-ss','40','-t','100','-i','3.mp4','-vn','-ar','8000','-f','f32le','-'])
x=np.frombuffer(raw,'<f4').reshape(-1,2)
out=Image.new('RGB',(800,800))
for i,t in enumerate([49,59,69,79,89,99,109,119]):
 raw=s.check_output([F,'-loglevel','error','-ss',str(t),'-i','3.mp4','-frames:v','1','-pix_fmt','rgb24','-f','rawvideo','-'])
 out.paste(Image.frombytes('RGB',(640,360),raw).crop((240,43,640,207)),(i%2*400,i//2*190))
 y=x[(t-40)*8000:(t-31)*8000]
 m=abs(np.fft.rfft(y.reshape(-1,400,2)*np.hanning(400)[None,:,None],axis=1))
 for band in [m[:,6:10].mean((1,2)),m[:,115:].mean((1,2))]:
  p=[i for i,b in enumerate(band) if b>np.percentile(band,99)*.34 and b==max(band[max(i-3,0):i+4])]
  print(t,p)
out.save('analysis/positions.jpg')
