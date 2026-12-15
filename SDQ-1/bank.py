"""Read complete transients. Pick a contiguous run of clean cycles without changing pitch."""
from render import *
import base64,json,wave,csv
fs=48000
def sample(x,high):
    t=x['time']; y=x['y']
    master=edges(x,'c4')
    freq=(len(master)-1)/(master[-1]-master[0])
    expected=(2 if high else 4)/freq
    a=edges(x,'c5' if high else 'c8')
    if len(a)<4:raise ValueError('No sustained switching')
    periods=np.diff(a)
    bad=np.flatnonzero(np.abs(periods/expected-1)>.035)
    groups=np.split(a,bad+1)
    g=max(groups,key=len)
    if len(g)<4:raise ValueError('No clean divider interval')
    # Preserve whole cycles, select phase safely away from the transistor switching edge.
    start=g[0]+expected*.24
    end=g[-1]+expected*.24
    if end>t[-1]:start-=expected*.44;end-=expected*.44
    n=round((end-start)*fs)
    # Oversample the adaptive-step voltage, then apply a low-pass before decimation.
    times=start+np.arange(n*4)*(end-start)/(n*4)
    z=np.interp(times,t,y)
    kernel=np.sinc(np.arange(-64,65)*.22)*np.hanning(129)
    sound=np.convolve(np.pad(z,64,mode='wrap'),kernel/kernel.sum(),mode='valid')[::4]
    sound-=sound.mean()
    rms=np.sqrt(np.mean(sound**2))
    if rms<.01:raise ValueError('No load signal')
    scale=max(abs(sound))/32760
    return dict(hz=round(freq,3),freq=round((len(g)-1)*fs/n,3),rms=round(float(rms),6),
                start=round(float(start),7),cycles=len(g)-1,excluded=len(bad),scale=float(scale),
                pcm=base64.b64encode(np.round(sound/scale).astype('<i2')).decode())
def build():
    bank=[];report=[];demo=[]
    for i in range(29):
        for h in range(2):
            x=dict(np.load(cache/f'{i}-{h}.npz'))
            s=sample(x,h)
            bank.append(s)
            report.append(dict(key=i+1,tap='a' if h else 'c',**{k:v for k,v in s.items() if k not in ('pcm','scale')}))
            if i==5:
                v=np.frombuffer(base64.b64decode(s['pcm']),'<i2')*s['scale']
                sig=np.resize(v,fs)
                sig[:480]*=np.linspace(0,1,480);sig[-480:]*=np.linspace(1,0,480)
                demo.append(sig)
    with open(root/'spice-check.csv','w',newline='') as f:
        writer=csv.DictWriter(f,fieldnames=report[0].keys());writer.writeheader();writer.writerows(report)
    with wave.open(str(root/'spice.wav'),'wb') as f:
        f.setparams((1,2,fs,0,'NONE',''))
        audio=np.concatenate(demo*2)
        f.writeframes(np.round(audio*26000/max(abs(audio))).astype('<i2').tobytes())
    params=json.loads((root/'spice-params.json').read_text())
    (root/'bank.js').write_text('const spiceParams='+json.dumps(params)+',spiceBank='+json.dumps(bank)+';\n')
    print('verified',len(bank),'min cycles',min(x['cycles'] for x in bank),'excluded',sum(x['excluded'] for x in bank))
if __name__=='__main__':build()

