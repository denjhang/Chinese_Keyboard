import wave,numpy as np
with wave.open('BV1wLkJBAERH.wav') as f:
 x=np.frombuffer(f.readframes(f.getnframes()),'<i2')
for t in (181.55,181.65,181.75,409.05,363.55,318.1,45.35):
 y=x[round(t*12000):round(t*12000)+2400]
 a=abs(np.fft.rfft(y*np.hanning(len(y)),12000))
 p=np.where((a[1:-1]>a[2:])&(a[1:-1]>a[:-2]))[0]+1
 print(t,[(int(i),round(float(20*np.log10(a[i]/max(a))),1)) for i in sorted(p,key=lambda j:-a[j])[:8]])
