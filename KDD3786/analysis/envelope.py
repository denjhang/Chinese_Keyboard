import subprocess as sp,imageio_ffmpeg as ff,numpy as np,glob
F=ff.get_ffmpeg_exe()
ids='BV12ViTBWEzn BV1TXvYBfExc BV1TQvYB8EoQ BV1TXvYBfEVS BV1MDvYBcExW BV1KRvYBtEJo'.split()
def samples(i,t,d):
 return np.frombuffer(sp.check_output([F,'-loglevel','error','-ss',str(t),'-i',f'audio/{ids[i]}.m4a','-t',str(d),'-ac','2','-ar','24000','-f','f32le','-']),'<f4').reshape(-1,2)
def peak(x):
 p=abs(np.fft.rfft((x-x.mean())*np.hanning(len(x)),10000));s=p[140:1700];return round((140+s.argmax())/100,2),round(float(s.max()/max(.001,p[1])),1)
if __name__=='__main__':
 for i,times in [(2,[18,21,28,400]),(3,[48,74,88,97,115,140,165,215,280]),(1,[110,163,192,224,240,276,300,325,410]),(4,[24,68]),(5,[10])]:
  for t in times:
   a=samples(i,t,3);p=abs(np.fft.rfft(a.reshape(-1,240,2)*np.hanning(240)[None,:,None],axis=1))
   print(i,t,*(peak(p[:,r,c].sum(1)) for c in range(2) for r in [slice(1,3),slice(4,25)]),''.join(' .:;-=+#@'[int(x)] for x in np.minimum(8,p[:,4:25,1].sum(1).reshape(-1,5).mean(1)/max(.01,np.percentile(p[:,4:25,1].sum(1),90))*8)))

