import wave,json
import numpy as np
from harmonics import analyze,root,wins,a,load
t=np.arange(48000*a['duration_ms']//1000)/48000
test=analyze((1+.2*np.cos(2*np.pi*16*t))*(np.cos(2*np.pi*161*t)+.5*np.cos(2*np.pi*644*t)),48000,161,16)
assert test['colourAM'][3]<.01 and test['AM'][3]>1.3 and abs(test['relative'][3]+6.02)<.02
tracks={}
for name in ['contact-stereo','contact-mix_photo','photo-shared-volts','photo-shared-pressure']:
    with wave.open(str(root/(name+'.wav'))) as w:
        assert w.getsampwidth()==2 and w.getnchannels()==2
        sr=w.getframerate()
        y=np.frombuffer(w.readframes(w.getnframes()),'<i2').reshape(-1,2)/32768
    for tag,x in zip(['L','R','mix'],[y[:,0],y[:,1],y.mean(1)]):
        tracks[name+'/'+tag]=analyze(x,sr,*( (644.75/4,15.66) if name=='contact-stereo' else (645.5/4,16.12)))
m=load('gate-trace')
v=dict(zip(m['nodes'],np.fromfile(root/'gate-trace.bin','<f4').reshape(m['frames'],-1).T))
for side in ['L','R']:v[side]=v['V9']-v[side+'SP']
v['V9_LOUT']=v['V9']-v['LOUT']
v['QL1_VBE']=v['LIN']-v['LE']
for name in ['PLUCK','MP','MG','MO','MW','LINPUT','LIN','QL1_VBE','LE','LLO','LB','LHI','LOUT','V9_LOUT','V9','L','R']:
    tracks[name]=analyze(v[name],48000,645.5/4,16.12)
for k,r in tracks.items():
    print(k,r['H8_H4_dB'],r['H8_H4_AM'],r['H8_H4_depth'])
for side in ['L','R']:
    assert abs(tracks[side]['H8_H4_dB']-tracks['contact-mix_photo/'+side]['H8_H4_dB'])<.03
(root/'organ-colour.json').write_text(json.dumps(dict(windows_ms=wins,window_ms=32,hop_ms=4,harmonics=list(range(1,9)),units='dB',tracks=tracks),indent=2,allow_nan=False))
