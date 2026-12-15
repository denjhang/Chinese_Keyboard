import imageio_ffmpeg as ff, subprocess as s,numpy as np
F=ff.get_ffmpeg_exe()
def get(*args):return s.check_output([F,'-loglevel','error','-y',*args])
for i in (21,31,350,410):
 get('-ss',str(i+.25),'-i','2.mp4','-frames:v','1',f'analysis/key{i}.png')
for t in [21.25,31,79.25,351,409]:
 a=np.frombuffer(get('-ss',str(t),'-i','2.mp4','-t','.22'.replace('.','0.'),'-ac','1','-ar','24000','-f','f32le','-'),'<f4')
 p=abs(np.fft.rfft(a*np.hanning(len(a)),24000))
 peaks=np.where((p[1:-1]>p[:-2])&(p[1:-1]>p[2:]))[0]+1
 print(t,[(int(j),round(float(20*np.log10(p[j]/p.max())),1)) for j in sorted(peaks,key=lambda i:-p[i])[:15]])
