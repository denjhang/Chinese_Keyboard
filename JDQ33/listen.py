"""Render the measured contact transition and three short listening comparisons."""
from contact import *
import wave
def save(n,x):
    with wave.open(n+'.wav','wb') as w:
        w.setparams((1,2,48000,0,'NONE',''))
        w.writeframes(np.rint(x*30000/np.max(np.abs(x))).astype('<i2').tobytes())
def render_audio():
    s=sequence()
    a=np.load(name(s))
    y=np.interp(np.arange(24960)/48000,a['time'],a['speaker'])
    save('contact',y)
    seq=[]
    for meter,mode in [(2,0),(3,1),(4,0)]:
        x=np.zeros(48000*5)
        for beat in range(meter*2):
            k=[14,14,16,19,17,17,16,14][beat]
            f,_,_,_,y=extract(np.load(name(path(k+1,1))),1) if beat<meter else extract(np.load(stored(5*k+1,False)),2)
            hz=f[1 if beat<meter else 3]
            t=np.arange(20736)/48000
            u=np.interp(t*hz%1,np.arange(257)/256,np.r_[y,y[0]])
            u*=np.minimum(1,np.minimum(t,.432-t)/.007)
            m=round(48000*beat*60/112)
            x[m:m+len(u)]+=u*.45
            kind=mode+int(beat%meter!=0)
            datum=json.loads(Path('beats.js').read_text().split('=',1)[1].strip().rstrip(';'))[0 if kind==0 else 1+(kind-1)*32+k]
            import base64
            hit=np.frombuffer(base64.b64decode(datum[1]),'<i2')*datum[0]
            x[m:m+len(hit)]+=hit*4
        seq.append(x[:round(48000*(meter*2*60/112+.4))])
    save('accompaniment',np.concatenate(seq))
if __name__=='__main__':render_audio()
