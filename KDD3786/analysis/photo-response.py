"""Matched contacts and pots, with the same time mask for every load."""
from organ_measure import root, load, audit, measure, np, json, wave, windows

drivers=load('photo-contacts')
source=load('organ-mix')['mix_photo']
for k in ['opt','C91_F']:
    assert drivers[k]==source[k]
report={}
for stem in ['contact-reference','contact-mix_photo','photo-free-volts','photo-free-pressure',
             'photo-sealed-volts','photo-sealed-pressure','contact-mix_fine','contact-mix_finer',
             'photo-shared-volts','photo-shared-pressure']:
    with wave.open(str(root/(stem+'.wav'))) as w:
        rate=w.getframerate()
        assert w.getsampwidth()==2 and w.getnframes()*1000==audit['duration_ms']*rate
        y=np.frombuffer(w.readframes(w.getnframes()),'<i2').reshape(-1,w.getnchannels())/32767
    if stem.startswith('photo-'):
        _,box,unit=stem.split('-')
        run=load('photo-shared-contacts') if box=='shared' else drivers
        assert run['opt']==source['opt'] and run['C91_F']==source['C91_F']
        y*=run['results'][box]['scales'][unit]
    elif stem=='contact-mix_photo':
        y*=source['scale']
    elif stem.startswith('contact-mix_fine'):
        tag=stem.split('_')[-1]
        run=load('organ-'+tag)['mix_'+tag]
        assert run['opt']==dict(source['opt'],substeps=64 if tag=='fine' else 128)
        assert run['C91_F']==source['C91_F'] and run['peak']<=1e-8
        y*=run['scale']
    channels={'mix':y.mean(axis=1)}
    if y.shape[1]==2:channels.update(L=y[:,0],R=y[:,1])
    report[stem]={}
    for side,x in channels.items():
        result=measure(x,rate)
        profiles=[]
        freq=np.arange(2,30.01,.1)
        power=np.zeros_like(freq)
        n=round(rate*.016)
        carrier=np.hanning(n)*np.exp(-2j*np.pi*645*np.arange(n)/rate)
        for (a,b),row in zip(windows,result['holds']):
            z=x[round(a*rate/1000):round(b*rate/1000)]
            idx=np.rint((np.arange(a,b,2)-8)*rate/1000).astype(int)
            frames=np.lib.stride_tricks.sliding_window_view(x,n)[idx]
            env=abs((frames-frames.mean(axis=1,keepdims=True))@carrier)
            am=(env/env.mean()-1)*np.hanning(len(env))
            power+=abs(np.exp(-2j*np.pi*np.outer(freq,np.arange(len(am))*.002))@am)**2
            spec=abs(np.fft.rfft((z-z.mean())*np.hanning(len(z)),rate*4))
            # Centre each harmonic on the observed fourth partial, +/- 8 Hz.
            peaks=[]
            for order in range(1,13):
                k=round(order*row['H4_Hz'])
                peaks.append(spec[k-32:k+33].max())
            profiles.append(20*np.log10(np.array(peaks)/peaks[3]))
        result['shape_dB']=np.median(profiles,axis=0).tolist()
        result['mod_Hz']=round(float(freq[power.argmax()]),1)
        result['profiles']=np.array(profiles).tolist()
        ref=report['contact-reference'].get('mix',result)
        result['shapeMAE_dB']=float(np.mean(np.abs(np.delete(np.subtract(result['shape_dB'],ref['shape_dB']),3))))
        result['pitch_cents']=float(1200*np.log2(result['median']['H4_Hz']/ref['median']['H4_Hz']))
        report[stem][side]=result
    d=report[stem]['mix']
    print(stem,*[round(d['median'][k],3) for k in ['H4_Hz','H4_H1_dB','depth645_dB']],round(d['shapeMAE_dB'],3))
text=json.dumps(report,allow_nan=False,separators=(',',':'))
(root/'photo-response.json').write_text(text)
(root/'photo-response.js').write_text('const photoResponse='+text+';')
