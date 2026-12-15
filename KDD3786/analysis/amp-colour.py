"""Summarize paired, full-board, six-press runs. No optimization or EQ."""
import json,wave
import numpy as np
from harmonics import analyze,root,load,wins,a

def measure(x,sr,reference=False):
    f,g=(644.75/4,15.66) if reference else (645.5/4,16.12)
    out=[]
    for w in wins:
        r=analyze(x,sr,f,g,[w])
        out.append([r['H8_H4_dB'],r['H8_H4_AM'],r['depth'][3],r['relative'][3]])
    return np.array(out)

def median(x):return np.round(np.median(x,axis=0),4).tolist()
with wave.open(str(root/'contact-stereo.wav')) as w:
    assert w.getnchannels()==2 and w.getsampwidth()==2
    mic=measure(np.frombuffer(w.readframes(w.getnframes()),'<i2').reshape(-1,2).mean(1)/32768,w.getframerate(),True)
rows=load('amp-sweep-raw')
assert len(rows)==17 and rows[0]['id']=='drawing'
for i,row in enumerate(rows):
    x=np.fromfile(root/row.pop('file'),'<f8').reshape(-1,2)
    assert len(x)==48*a['duration_ms'] and np.isfinite(x).all()
    mix=measure(x.mean(1),48000)
    if not i:
        baseline=mix
        prior=load('organ-colour')['tracks']['photo-shared-pressure/mix']
        assert abs(median(mix)[0]-prior['H8_H4_dB'])<.01
    row.update(presses=mix.tolist(),median=median(mix),pairedChange=median(mix-baseline),
               medianAbsError=median(abs(mix-mic)),
               improvedCount=(abs(mix-mic)<abs(baseline-mic)).sum(0).tolist())
    row['dc']['QL1_VBE']=row['dc']['LIN']-row['dc']['LE']
    print(row['id'],row['parameter'],row['factor'],row['median'],row['improvedCount'])
assert all(r['residual']<=1e-8 for r in rows)
assert len({r['file'] for r in load('amp-sweep-raw')})==len(rows)
report=dict(metrics=['H8_H4_dB','H8_H4_AM_dB','H4_depth_dB','H4_H1_dB'],
            windows_ms=wins,reference=mic.tolist(),referenceMedian=median(mic),
            conditions=load('organ-mix')['mix_photo']['opt']|dict(speaker='shared'),rows=rows)
(root/'amp-colour.json').write_text(json.dumps(report,indent=2,allow_nan=False))
(root/'amp-colour-data.js').write_text('const ampColourStudy='+json.dumps(report,allow_nan=False)+';')
