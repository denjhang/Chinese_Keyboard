"""Screen recordings for stable spectral peaks, without assigning tone switches."""
import imageio_ffmpeg as ff, numpy as np, subprocess as sp,csv
from pathlib import Path
with open('video-peaks.csv','w',newline='') as f:
    writer=csv.writer(f)
    writer.writerow(['video','start_s','peak_Hz','peak_vs_next_dB','H2_dB','H3_dB'])
    for p in Path('.').glob('BV*.m4a'):
        y=np.frombuffer(sp.check_output([ff.get_ffmpeg_exe(),'-loglevel','error','-i',p,'-ac','1','-ar','12000','-f','f32le','-']),'<f4')
        values=[]
        for i in range(0,len(y)-4800,2400):
            x=y[i:i+4800]
            if x.std()<.005:continue
            a=20*np.log10(1e-9+np.abs(np.fft.rfft(x*np.hanning(len(x)),12000)))
            j=60+a[60:1100].argmax()
            gap=a[j]-max(a[50:j-9].max(),a[j+10:4000].max())
            if gap<6:continue
            h=[round(float(a[j*m-5:j*m+6].max()-a[j]),2) for m in (2,3)]
            values.append([p.name.split('.')[0],i/12000,j,round(float(gap),2),*h])
        writer.writerows(values)
        print(p,len(values),sorted(values,key=lambda x:x[3])[-2:])
with open('video-peaks.csv') as f:
    h=[float(r['H3_dB']) for r in csv.DictReader(f) if r['video']=='BV1Btg46NExx' and r['peak_Hz']=='437' and float(r['H2_dB'])<-25]
    target=np.median(h)
    f0=437
    a=(2*np.pi*f0*33000*2.2e-9)**2
    ratio=10**(target/20)*3*np.sqrt((1+9*a)/(1+a))
    cutoff=f0*np.sqrt((9*ratio-1)/(1-ratio))
    print(len(h),target,cutoff)
    Path('response.js').write_text(f'const refHz={f0},cutoff={cutoff:.2f}\n')
