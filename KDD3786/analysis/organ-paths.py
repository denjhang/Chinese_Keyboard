from pathlib import Path
import json,wave
import numpy as np
root=Path(__file__).resolve().parent
def measure(x,fs):
    x=x[int(.25*fs):int(fs)].astype(float)
    x-=x.mean()
    a=abs(np.fft.rfft(x*np.hanning(len(x)),4*fs))
    bands=np.array([a[4*155*i:4*170*i].max() for i in range(1,9)])
    env=np.std(x.reshape(75,-1),axis=1)
    # 40 ms Hann windows suppress the neighbouring harmonics.
    n=round(.04*fs)
    frames=np.lib.stride_tricks.sliding_window_view(x,n)[::fs//100]
    h4=np.abs(frames@(np.hanning(n)*np.exp(-2j*np.pi*645*np.arange(n)/fs)))
    def depth(y):return round(float(20*np.log10(np.percentile(y,90)/np.percentile(y,10))),2)
    return dict(rms=round(float(x.std()),6),peakHz=float(np.argmax(a[240:10400])+240)/4,
                H4vsH1_dB=round(float(20*np.log10(bands[3]/bands[0])),2),
                envelope_dB=depth(env),H4_envelope_dB=depth(h4))
with wave.open(str(root.parent/'Organ-ABC.wav')) as w:
    ref=np.frombuffer(w.readframes(w.getframerate()),'<i2').reshape(-1,w.getnchannels())[:,0]/32768
    report={'recording_FS':measure(ref,w.getframerate())}
for row in json.loads((root/'paths-meta.json').read_text()):
    name=row['name']
    a=np.fromfile(root/('paths-'+name+'.bin'),'<f4').reshape(-1,2)
    report[name]={'settings':row['opt'],'edges':row['edges'],'C91_F':row['C91_F']}
    if name.startswith('mand'):
        probes=np.fromfile(root/('paths-probe-'+name+'.bin'),'<f4').reshape(-1,len(row['nodes']))
        diagnostics={}
        for n,x in zip(row['nodes'],probes.T):
            events=np.flatnonzero((x[1:]>4)&(x[:-1]<=4))/8
            if n=='VIB':
                diagnostics[n]=dict(rising_ms=events.tolist())
            else:
                diagnostics[n]=measure(x,8000)
                if n=='F4':
                    diagnostics[n]['mean_Hz_by_100ms']=(np.histogram(events,np.arange(13)*100)[0]*10).tolist()
        # Group by the envelope capacitor voltage. Keep the measured DC level for switching.
        segment=probes[2000:8000]
        me=segment[:,row['nodes'].index('ME')]
        groups={}
        for label,mask in [('bottom',me<=np.percentile(me,25)),('top',me>=np.percentile(me,75))]:
            def voltage(n):return segment[mask,row['nodes'].index(n)].astype(float)
            groups[label]=dict(ME_mean_V=float(voltage('ME').mean()),
                               MG_p95_V=float(np.percentile(voltage('MG'),95)),
                               MO_below_1V_fraction=float(np.mean(voltage('MO')<1)),
                               MO_ac_rms_V=float(voltage('MO').std()))
        diagnostics['C91_quartiles']=groups
        report[name]['probe']=diagnostics
        print(groups)
    for key,x in [('left_V',a[:,0]),('right_V',a[:,1]),('average_V',a.mean(axis=1))]:
        report[name][key]=measure(x,row['opt']['rate'])
print(report['recording_FS'])
for k,v in list(report.items())[1:]:
    print(k,*(list(v[c].values()) for c in ['left_V','right_V']))
(root/'organ-paths.json').write_text(json.dumps(report,indent=2,allow_nan=False))
