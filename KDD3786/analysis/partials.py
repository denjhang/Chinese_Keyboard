from envelope import *
for i,t,f in [(1,250.3,644),(1,276,512),(2,21.1,572),(3,165,512),(5,11.25,644)]:
 x=samples(i,t,1.8)[:,1]
 p=abs(np.fft.rfft(x[:10800]*np.hanning(10800),24000))
 print(t,[(round(k*f/4),round(float(20*np.log10(max(p[round(k*f/4)-12:round(k*f/4)+12])/p.max())))) for k in range(1,21)])
 m=abs(np.fft.rfft(x.reshape(-1,480)*np.hanning(480),2400))
 for a in [f,2*f,4*f]:
  v=m[:,round(a/10)];print(''.join(' .-:~++O#@'[int(j)] for j in v/v.max()*9))
