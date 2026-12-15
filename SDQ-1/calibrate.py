"""Run from this folder with Node and numpy. No source samples enter the synth."""
import numpy as np, subprocess as sp, json, pathlib
fs=48000
def run(cmd):
    return np.frombuffer(sp.check_output(cmd),'<f4')
import wave
with wave.open('AB.wav') as src:
    raw=np.frombuffer(src.readframes(src.getnframes()),'<i2')/32768
    x=np.interp(np.arange(round(len(raw)*fs/src.getframerate()))*src.getframerate()/fs,np.arange(len(raw)),raw)
def sim(high):
    code="""const s=require('./circuit'),e=new s.Engine(s.create(),5,%s,.4);
    process.stdout.write(Buffer.from(e.fill(new Float32Array(48000*3)).buffer))"""%str(high).lower()
    return run(['node','-e',code])
def bands(signal,f):
    y=abs(np.fft.rfft(signal*np.hanning(len(signal)),fs*2))**2
    def band(h):
        return 10*np.log10(1e-16+y[int(2*h*f*.975):int(2*h*f*1.025)].sum())
    return np.array([band(i) for i in range(1,int(5200/f)+1,2)])
def vibrato(signal,f,h):
    k=int(f*h)
    a=[]
    for i in range(0,len(signal)-1920,240):
        z=abs(np.fft.rfft(signal[i:i+1920]*np.hanning(1920),fs))
        a.append((k-75+z[k-75:k+76].argmax())/h)
    hz=abs(np.fft.rfft((a-np.mean(a))*np.hanning(len(a)),2000))
    return [round(v,2) for v in [*np.percentile(a,[5,95]),(30+hz[30:80].argmax())/10]]
segments=[(71.9,72.24,73.65,74.65,275,11),(72.55,73.24,75.35,76.85,550,5)]
def clip(a,b):return x[round((a-71.77)*fs):round((b-71.77)*fs)]
tones=[sim(False),sim(True)]
# Compare absolute amplitudes under the same volume setting. Smooth, bounded log gains.
points=[]
for (a,b,c,d,f,h),tone in zip(segments,tones):
    ref=clip(a,b)
    src=tone[fs:fs+len(ref)]
    diff=bands(ref,f)-bands(src,f)
    points.extend(zip(f*np.arange(1,2*len(diff),2),diff))
points=sorted(points)
freq,db=np.array(points).T
db=np.clip(db-db.max(),-32,0)
curve=[[0,-48],[105,-20],[205,-6]]+[[int(h),round(v,2)] for h,v in zip(freq,db)]+[[6200,-35],[9000,-55],[24000,-70]]
pathlib.Path('response.js').write_text('const response='+json.dumps(curve)+';\n')
# Symmetric FIR, also implemented in app.js
def fir():
    a,b=np.array(curve).T
    taps=np.fft.fftshift(np.fft.irfft(10**(np.interp(np.arange(513)*fs/1024,a,b)/20)))
    return taps*np.hanning(1024)
lines=[]
for (a,b,c,d,f,h),tone in zip(segments,tones):
    ref=clip(c,d)
    out=np.convolve(tone,fir(),'same')[fs:fs+len(ref)]
    lines.append('K1 %d Hz, %.2f-%.2f s'%(f,c,d))
    for name,sig in [('video',ref),('circuit',tone[fs:fs+len(ref)]),('filtered',out)]:
        power=bands(sig,f)
        lines.append('%s F05/F95/modulation Hz %s H1/3/5/7 dB %s'%(name,list(map(float,vibrato(sig,f,h))),list(map(float,np.round(power[:4]-power[0],1)))))
report='\n'.join(lines)
print(report)
pathlib.Path('comparison.txt').write_text(report+'\n')



# Render C-key comparison. The recording is only used for fitting, never mixed.
pair=np.concatenate([s[fs:fs*2] for s in tones]*2)
for name,y in [('load',pair),('model',np.convolve(pair,fir(),'same'))]:
    y=y-y.mean()
    with wave.open(name+'.wav','wb') as w:
        w.setparams((1,2,fs,0,'NONE',''))
        w.writeframes((y*.75/max(abs(y))*32767).astype('<i2').tobytes())
