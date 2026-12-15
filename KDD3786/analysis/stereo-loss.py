"""Compare complex L/R spectra at the same frequency within each held note."""
from organ_measure import root,windows,audit,np,json,wave

def loss(pair):
    l,r=pair
    # Attenuation relative to an equal-phase sum of the observed magnitudes.
    return float(20*np.log10(max(abs(l+r)/(abs(l)+abs(r)),1e-12)))
assert abs(loss([1,1]))<1e-10 and abs(loss([1,1j])+3.0103)<.0001
assert loss([1,-1])<-200
def analyze(name):
    with wave.open(str(root/(name+'.wav'))) as w:
        sr=w.getframerate()
        assert w.getnchannels()==2 and w.getsampwidth()==2
        assert w.getnframes()*1000==audit['duration_ms']*sr
        x=np.frombuffer(w.readframes(w.getnframes()),'<i2').reshape(-1,2).astype(float)
    holds=[]
    for a,b in windows:
        y=x[round(a*sr/1000):round(b*sr/1000)]
        z=np.fft.rfft((y-y.mean(0))*np.hanning(len(y))[:,None],sr*4,axis=0)
        pair=[]
        for lo,hi in [(155,168),(620,670)]:
            q=z[4*lo:4*hi+1]
            band=float(10*np.log10(np.sum(abs(q.sum(axis=1))**2)/np.sum(abs(q).sum(axis=1)**2)))
            assert band<=1e-9
            k=4*lo+np.argmax(abs(q.sum(axis=1)))
            l,r=z[k]
            pair.append(dict(Hz=k/4,phase_deg=float(np.angle(l*r.conjugate(),deg=True)),
                             R_L_dB=float(20*np.log10(abs(r/l))),sum_dB=loss([l,r]),
                             band_dB=band,aligned=float(abs(l)+abs(r)),observed=float(abs(l+r))))
        low,high=pair
        observed=float(20*np.log10(high['observed']/low['observed']))
        aligned=float(20*np.log10(high['aligned']/low['aligned']))
        delta=high['sum_dB']-low['sum_dB']
        assert abs(observed-aligned-delta)<1e-8
        holds.append(dict(ms=[a,b],H1=low,H4=high,observed=observed,aligned=aligned,delta=delta,
                          band_delta=high['band_dB']-low['band_dB']))
    med={k:float(np.median([h[k] for h in holds])) for k in ['observed','aligned','delta','band_delta']}
    med.update({k:float(np.median([h[k]['sum_dB'] for h in holds])) for k in ['H1','H4']})
    print(name,{k:round(v,3) for k,v in med.items()})
    return dict(median=med,holds=holds)

names=['contact-stereo','contact-mix_photo','photo-sealed-pressure','contact-mix_fine','contact-mix_finer']
result={k:analyze(k) for k in names+['photo-shared-pressure']}
text=json.dumps(result,allow_nan=False,separators=(',',':'))
(root/'stereo-loss.json').write_text(text)
(root/'stereo-loss.js').write_text('const stereoLoss='+text+';')
