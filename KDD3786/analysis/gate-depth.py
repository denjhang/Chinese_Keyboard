"""Short-time demodulation at 645 Hz. Discard the margins of each key press."""
from pathlib import Path
import json,wave
import numpy as np
root=Path(__file__).resolve().parent
def read(name):return json.loads((root/(name+'.json')).read_text())
meta=read('gate-trace')
audit=read('contact-audit')
events=audit['events']+[[audit['duration_ms'],0]]
windows=[(a+100,b-100) for (a,k),(b,_) in zip(events,events[1:]) if k and b-a>=300]
rate=meta['opt']['rate']
volts=dict(zip(meta['nodes'],np.fromfile(root/'gate-trace.bin','<f4').reshape(meta['frames'],-1).T))
for side in ('L','R'):volts[side]=volts['V9']-volts[side+'SP']
volts['mix']=(volts['L']+volts['R'])/2
def audio(name):
    with wave.open(str(root/('contact-'+name+'.wav'))) as w:
        return w.getframerate(),np.frombuffer(w.readframes(w.getnframes()),'<i2').reshape(-1,w.getnchannels())/32768
sr,wav=audio('mix_photo')
assert sr==rate
err=np.max(abs(wav*read('organ-mix')['mix_photo']['scale']*32768/32767-np.column_stack([volts['L'],volts['R']])))
assert err<.0001
def amp(x,sr):
    # A centred 16 ms Hann window every 2 ms. Remove constant offsets.
    t=np.arange(8,audit['duration_ms']-8,2)
    n=round(.016*sr)
    y=np.lib.stride_tricks.sliding_window_view(x,n)[np.rint((t-8)*sr/1000).astype(int)]
    h=np.hanning(n)
    carrier=h*np.exp(-2j*np.pi*645*np.arange(n)/sr)
    return t,abs((y-y.mean(axis=1,keepdims=True))@carrier)*2/h.sum()
def quantify(t,x):
    rows=[]
    for a,b in windows:
        v=x[(t>=a)&(t<b)]
        lo,hi=np.percentile(v,[10,90])
        rows.append(dict(ms=[a,b],p10=float(lo),p90=float(hi),depth_dB=float(20*np.log10(hi/lo))))
    return dict(held=rows,median_dB=float(np.median([row['depth_dB'] for row in rows])))
sr,reference=audio('reference')
signals={'reference':amp(reference.mean(axis=1),sr)}
sr2,stereo=audio('stereo')
assert sr2==sr and np.max(abs(reference[:,0]-stereo.mean(axis=1)))<=1/32768
signals['micL']=amp(stereo[:,0],sr)
signals['micR']=amp(stereo[:,1],sr)
volts['QL1_VBE']=volts['LIN']-volts['LE']
for name in 'PLUCK MP MG MO MW LINPUT LIN QL1_VBE LE LLO LB LHI LOUT L R mix'.split():signals[name]=amp(volts[name],rate)
metrics={name:quantify(*pair) for name,pair in signals.items()}
for k,v in metrics.items():print(k,round(v['median_dB'],3))
t=signals['mix'][0]
ix=t*48
steady=np.logical_or.reduce([(t>=a)&(t<b) for a,b in windows])
out=dict(windows=windows,metrics=metrics,audio_error_V=float(err))
for k in ['VIB','CLK3','TRIG','ME']:
    x=volts[k]
    out[k]=dict(p10_p90_V=np.percentile(x[ix[steady]],[10,90]).tolist(),edges_ms=(np.flatnonzero((x[1:]>=4.5)&(x[:-1]<4.5))/48).round(3).tolist())
me=volts['ME'][ix]
out['ME']['correlation_MO_645']=float(np.corrcoef(me[steady],signals['MO'][1][steady])[0,1])
out['stereo_correlation']=float(np.corrcoef(stereo.T)[0,1])
for name,(_,env) in signals.items():
    f=np.arange(2,30.01,.1)
    spectra=[]
    for a,b in windows:
        z=env[(t>=a)&(t<b)]
        z=(z/z.mean()-1)*np.hanning(len(z))
        spectra.append(abs(np.exp(-2j*np.pi*np.outer(f,np.arange(len(z))*.002))@z)**2)
    power=np.sum(spectra,axis=0)
    metrics[name]['omit_one_Hz']=[round(float(f[np.argmax(power-s)]),1) for s in spectra]
    metrics[name]['mod_peak_Hz']=round(float(f[np.argmax(power)]),1)
    print(name,metrics[name]['mod_peak_Hz'])
display={'windows':windows,'tracks':{},'start':audit['start'],'depth':{},'freq':{}}
for name,(_,env) in signals.items():
    display['tracks'][name]=np.round(20*np.log10(np.maximum(env/np.median(env[steady]),1e-4)),2).tolist()
    display['depth'][name]=round(metrics[name]['median_dB'],2)
    display['freq'][name]=metrics[name]['mod_peak_Hz']
display['tracks']['ME']=me.astype(float).round(3).tolist()
display['clk']=out['CLK3']['edges_ms']
colour=read('organ-colour')
assert colour['windows_ms']==[list(pair) for pair in windows]
aliases=dict(reference='contact-stereo/mix',micL='contact-stereo/L',micR='contact-stereo/R',mix='contact-mix_photo/mix')
display['colour']={k:[round(colour['tracks'][aliases.get(k,k)][field],2) for field in ('H8_H4_dB','H8_H4_AM')] for k in signals}
(root/'gate-data.js').write_text('const gateTrace='+json.dumps(display,separators=(',',':'),allow_nan=False)+';',encoding='utf8')
print(out['ME']['p10_p90_V'],out['ME']['correlation_MO_645'])
(root/'gate-depth.json').write_text(json.dumps(out,indent=2,allow_nan=False))
