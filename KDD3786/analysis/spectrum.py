import imageio_ffmpeg as ff,subprocess as s,numpy as np
a=s.check_output([ff.get_ffmpeg_exe(),'-loglevel','error','-i','3.mp4','-vn','-ar','8000','-f','f32le','-'])
z=np.frombuffer(a,'<f4').reshape(-1,2)
print(np.corrcoef(z.T))
for t in [40,50,60,70,80,90,100,110,120,130,150,200,245,290]:
 u=z[8000*t:8000*(t+8)]
 m=np.abs(np.fft.rfft(u.reshape(-1,400,2)*np.hanning(400)[None,:,None],axis=1))
 print(t, [int(j) for j in m.mean((0,2)).argsort()[:-5:-1]*20])
 for band in [m[:,5:12].mean((1,2)),m[:,115:].mean((1,2))]:
  print(''.join(' .,:-=+O#@'[int(x)] for x in np.minimum(9,np.sqrt(band/np.percentile(band,99))*9)))
