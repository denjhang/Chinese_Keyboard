import wave,numpy as np,csv
with wave.open('BV1wLkJBAERH.wav') as w:x=np.frombuffer(w.readframes(w.getnframes()),'<i2')
with open('beat-peaks.csv','w',newline='') as h:
 writer=csv.writer(h)
 writer.writerow(['seconds','Hz1','Hz2','Hz3','Hz4','Hz5','Hz6','Hz7','Hz8'])
 for j in range(3400,4650):
    t=j/10
    a=abs(np.fft.rfft(x[j*1200:j*1200+2400]*np.hanning(2400),12000))
    p=np.where((a[1:-1]>a[2:])&(a[1:-1]>a[:-2]))[0]+1
    row=[t]+[int(n) for n in sorted(p,key=lambda k:-a[k]) if n>42][:8]
    writer.writerow(row)
    if j%10==0 and 375<=t<445:print(*row[:6])
