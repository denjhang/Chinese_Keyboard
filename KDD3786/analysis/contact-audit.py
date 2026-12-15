"""Time-align key motion and harmonic level on local BV1TXvYBfExc."""
from envelope import samples,F,ids
from pathlib import Path
import numpy as np,subprocess as sp,json
from PIL import Image,ImageDraw
start=250.3
fs=24000
frames=90
stereo=samples(1,start,frames/20)
x=stereo.mean(axis=1)
raw=sp.check_output([F,'-loglevel','error','-ss',str(start),'-i','1.mp4','-t',str(frames/20),
    '-vf','fps=20,scale=720:406,crop=200:148:358:258','-f','rawvideo','-pix_fmt','rgb24','-'])
pics=np.frombuffer(raw,'u1').reshape(-1,148,200,3)
out=Image.new('RGB',(1000,16*122))
draw=ImageDraw.Draw(out)
rows=[]
for j,p in enumerate(pics):
    y=x[1200*j:1200*(j+1)]
    a=2*abs(np.fft.rfft(y*np.hanning(len(y)),fs))/np.hanning(len(y)).sum()
    db=20*np.log10(max(a[625:665]))
    t=start+(j+.5)/20
    gap=(p[66:85,94:115].mean(2)<100).sum()/19
    rows.append(dict(time=round(t,3),h4=round(float(db),2),gap_px=round(float(gap),3)))
    if j<80:
        u,v=j%5*200,j//5*122
        out.paste(Image.fromarray(p[:122]),(u,v))
        draw.text((u,v),f'{t:.2f}  {db:.0f}',fill='red' if db<-36 else 'yellow',stroke_width=1,stroke_fill='black')
out.save('analysis/contact-check.jpg',quality=92)
assert len(rows)==frames
# Vision only. Clock quantisation is 50 ms. Check that the separation survives ROI threshold changes.
def timeline(threshold):
    down=False
    changes=[]
    for j,r in enumerate(rows):
        if (r['gap_px']>threshold)!=down:
            down=not down
            changes.append([j*50,21 if down else 0])
    return changes
events=timeline(2.5)
assert all(len(timeline(t))==len(events) for t in [2.4,2.6,2.7])
print(events)
root=Path(__file__).resolve().parent
report=dict(video=ids[1],start=start,duration_ms=4500,events=events,rows=rows)
(root/'contact-audit.json').write_text(json.dumps(report,indent=2))
with __import__('wave').open(str(root/'contact-reference.wav'),'wb') as w:
    w.setparams((1,2,fs,0,'NONE','NONE'))
    w.writeframes(np.clip(np.round(x*32768),-32768,32767).astype('<i2').tobytes())
with __import__('wave').open(str(root/'contact-stereo.wav'),'wb') as w:
    w.setparams((2,2,fs,0,'NONE','NONE'))
    w.writeframes(np.clip(np.round(stereo*32768),-32768,32767).astype('<i2').tobytes())
