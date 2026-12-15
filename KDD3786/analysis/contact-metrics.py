import json,wave
import numpy as np
from pathlib import Path
root=Path(__file__).resolve().parent
audit=json.loads((root/'contact-audit.json').read_text())
runs=json.loads((root/'contact-runs.json').read_text())
mix=json.loads((root/'organ-mix.json').read_text())
events=audit['events']+[[audit['duration_ms'],0]]
windows=[(a+100,b-100) for (a,k),(b,_) in zip(events,events[1:]) if k and b-a>=300]
def depth(v):
    d=np.percentile(v,[10,90])
    return round(float(20*np.log10(d[1]/d[0])),2)
def measure(x,sr):
    env=x.reshape(-1,sr//100).std(axis=1)
    def at(a,b):
        y=x[a*sr//1000:b*sr//1000]
        spec=np.abs(np.fft.rfft((y-y.mean())*np.hanning(len(y)),sr*4))
        h1=spec[600:700].max()
        h4=spec[2400:2800].max()
        return dict(ms=[a,b],depth_dB=depth(env[a//10:b//10]),
            H4_H1_dB=round(float(20*np.log10(h4/h1)),2),peak_Hz=float(240+spec[240:10400].argmax())/4)
    steady=[at(a,b) for a,b in windows]
    # Sum power, not phasors. A change of contact may reset the phase.
    freq=np.arange(2,30.01,.1)
    energy=[]
    for a,b in windows:
        y=env[a//10:b//10]
        z=(y/y.mean()-1)*np.hanning(len(y))
        energy.append(abs(np.exp(-2j*np.pi*np.outer(freq,np.arange(len(z))/100))@z)**2)
    def dominant(power):return round(float(freq[np.argmax(power)]),1)
    return dict(including_release=at(320,1070),held=steady,
        modulation_Hz=dominant(np.sum(energy,axis=0)),window_peaks_Hz=list(map(dominant,energy)),
        held_median_dB=round(float(np.median([s['depth_dB'] for s in steady])),3))
out={}
drivers=[f'driver-{m}-{s}' for m in ['free','sealed'] for s in ['volts','pressure']]
for name in ['reference',*runs,*drivers,*mix]:
    stem=name if name in drivers else 'contact-'+name
    with wave.open(str(root/f'{stem}.wav')) as w:
        sr=w.getframerate()
        x=np.frombuffer(w.readframes(w.getnframes()),'<i2').reshape(-1,w.getnchannels())/32768
    assert len(x)*1000==sr*audit['duration_ms']
    out[name]={'mono':measure(x.mean(1),sr)}
    if x.shape[1]==2:
        for i,c in enumerate(['left','right']):out[name][c]=measure(x[:,i],sr)
    for d in out[name].values():
        d['median_H4_H1_dB']=round(float(np.median([r['H4_H1_dB'] for r in d['held']])),3)
    d=out[name]['mono']
    print(name,d['held_median_dB'],d['median_H4_H1_dB'],[s['peak_Hz'] for s in d['held']])
(root/'contact-metrics.json').write_text(json.dumps(out,indent=2,allow_nan=False))
order=['reference','baseline','accomp','mand_B','driver-free-pressure','driver-sealed-pressure','mix_B','mix_off','mix_A','mix_photo']
tracks=[]
for n in order:
    track=out[n]['mono'].copy()
    for side in ('left','right'):
        if side in out[n]:
            track[side]={k:out[n][side][k] for k in ['held_median_dB','median_H4_H1_dB']}
    tracks.append(track)
(root/'contact-data.js').write_text('const contactData='+json.dumps(tracks,allow_nan=False)+';',encoding='utf8')
