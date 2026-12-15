import numpy as np,wave,glob,collections
for file in glob.glob('BV*.wav'):
    with wave.open(file) as w:
        x=np.frombuffer(w.readframes(w.getnframes()),'<i2')
    rows=[]
    for i in range(0,len(x)-2400,1200):
        y=abs(np.fft.rfft(x[i:i+2400]*np.hanning(2400),12000))
        f=y[130:1400].argmax()+130
        if y[f]>1e5:rows.append((i/12000,f,y[f]))
    print(file,len(x)/12000,collections.Counter(round(f/3)*3 for t,f,a in rows).most_common(12))
    np.savetxt(file+'.csv',rows,delimiter=',',fmt='%.2f',header='seconds,peakHz,magnitude')
