"""Compare held-note spectra and 645 Hz modulation without phase alignment."""
from pathlib import Path
import json, wave
import numpy as np

root=Path(__file__).resolve().parent
def load(name):
    return json.loads((root/(name+'.json')).read_text(encoding='utf8'))
audit=load('contact-audit')
events=audit['events']+[[audit['duration_ms'],0]]
windows=[(a+100,b-100) for (a,key),(b,_) in zip(events,events[1:]) if key]
assert len(windows)==6

def measure(x,rate):
    n=round(rate*.016)
    h=np.hanning(n)
    carrier=h*np.exp(-2j*np.pi*645*np.arange(n)/rate)
    rows=[]
    for a,b in windows:
        idx=np.rint((np.arange(a,b,2)-8)*rate/1000).astype(int)
        frames=np.lib.stride_tricks.sliding_window_view(x,n)[idx]
        env=abs((frames-frames.mean(axis=1,keepdims=True))@carrier)
        lo,hi=np.percentile(env,[10,90])
        segment=x[round(a*rate/1000):round(b*rate/1000)]
        spectrum=abs(np.fft.rfft((segment-segment.mean())*np.hanning(len(segment)),rate*4))
        def peak(low,high):
            k=low*4+np.argmax(spectrum[low*4:high*4+1])
            return k/4,spectrum[k]
        f1,h1=peak(155,168)
        f4,h4=peak(620,670)
        rows.append(dict(start_ms=a,H1_Hz=f1,H4_Hz=f4,H4_H1_dB=20*np.log10(h4/h1),
                         depth645_dB=20*np.log10(hi/lo),rms=np.sqrt(np.mean(segment**2))))
    median={k:float(np.median([r[k] for r in rows])) for k in rows[0] if k!='start_ms'}
    assert np.isfinite(list(median.values())).all()
    return dict(median=median,holds=rows)

