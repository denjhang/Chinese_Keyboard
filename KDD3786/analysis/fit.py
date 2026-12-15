import numpy as np, imageio_ffmpeg as ff, subprocess as s
x=np.frombuffer(s.check_output([ff.get_ffmpeg_exe(),'-loglevel','error','-ss','12','-i','audio/BV1TQvYB8EoQ.m4a','-t','25','-ac','1','-ar','24000','-f','f32le','-']),'<f4')
for t in np.arange(12,36,.25):
 y=x[round((t-12)*24000):][:6000];p=abs(np.fft.rfft(y*np.hanning(len(y)),24000));f=p.argmax()
 if abs(f-572)<6:print(t,f,[round(float(20*np.log10(max(p[j*f-14:j*f+15])/p[f])),1) for j in range(1,9)])
np.save('analysis/organ.npy',x)
