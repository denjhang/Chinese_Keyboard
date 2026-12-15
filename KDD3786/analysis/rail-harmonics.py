"""Six held notes. Compare distortion before and after the left amplifier."""
import numpy as np, wave,json,argparse
from held_am import root,windows,load
def analyse(x,sr,carrier):
    # H4 is the dominant PLUCK pitch. H8 and H12 are its 2nd and 3rd partials.
    n=round(.032*sr)
    h=np.hanning(n)
    basis=h[:,None]*np.exp(-2j*np.pi*carrier*np.outer(np.arange(n)/sr,[1,2,3]))*2/h.sum()
    data=[]
    for a,b in windows:
        mid=np.arange(a+16,b-15,4)*.001
        start=np.rint(sr*mid-n/2).astype(int)
        frames=np.lib.stride_tricks.sliding_window_view(x,n)[start]
        c=(frames-frames.mean(1,keepdims=True))@basis
        db=20*np.log10(np.maximum(abs(c),1e-12))
        # Circular concentration of phase(2f)-2*phase(f), invariant to time origin.
        phase=np.angle(c[:,1])-2*np.angle(c[:,0])
        vec=np.mean(np.exp(1j*phase))
        data.append([*np.median(db[:,1:]-db[:,0,None],axis=0),abs(vec),
                     np.ptp(np.percentile(db[:,0],[10,90])),np.median(db[:,0])])
    fields=['H8_H4_dB','H12_H4_dB','lock','depth_dB','H4_dB']
    return dict(zip(fields,np.median(data,axis=0).tolist()),notes=np.array(data).tolist())
def read_v(tag):
    return np.fromfile(root/('rail-'+tag+'.bin'),'<f4').reshape(-1,15).T.astype(float)
def run():
    with wave.open(str(root/'contact-stereo.wav')) as w:
        assert w.getsampwidth()==2 and w.getnchannels()==2
        sr=w.getframerate()
        stereo=np.frombuffer(w.readframes(w.getnframes()),'<i2').reshape(-1,2)/32768
    mic={n:analyse(z,sr,644.75) for n,z in zip(['L','R','mix'],[*stereo.T,stereo.mean(1)])}
    out={}
    for tag in ['drive20','drive40','drive60','drive80','drive95','base','mixCut','organCut']:
        v=read_v(tag)
        assert v.shape==(15,216000)
        upper=v[2]-v[6]<.5
        dual=(v[9]-v[6]>.5)&(v[9]-v[2]>.1)
        ix=np.concatenate([np.arange(a*48,b*48) for a,b in windows])
        row=dict(upper_pct=100*float(upper[ix].mean()),dual_pct=100*float(dual[ix].mean()))
        left,right=v[2]-v[4],v[2]-v[5]
        for n,z in [('MO',v[8]),('LINPUT',v[7]),('LOUT',v[6]),('L',left),('R',right),('mix',(left+right)/2)]:
            row[n]=analyse(z,48000,645.5)
        row['H8_delta_dB']=row['L']['H8_H4_dB']-row['LINPUT']['H8_H4_dB']
        out[tag]=row
        print(tag,np.round([row['upper_pct'],row['dual_pct'],row['LINPUT']['H8_H4_dB'],*list(row['L'].values())[:5]],3))
    print('mic',np.round(list(mic['L'].values())[:5],3))
    air={}
    levels=(20,40,60,80,95,100)
    waves={k:np.fromfile(root/f'pressure-air{k}.bin','<f8').reshape(216000,2) for k in levels}
    peak=max(np.max(np.abs(x)) for x in waves.values())
    assert 0<peak<np.inf
    for k,z in waves.items():
        v=read_v('air'+str(k))
        high=v[2]-v[6]<.5
        row=dict(upper_pct=float(100*high[ix].mean()),LINPUT=analyse(v[7],48000,645.5))
        for side,j in [('L',0),('R',1),('mix',None)]:
            voltage=v[2]-(v[4+j] if j is not None else (v[4]+v[5])/2)
            pa=z[:,j] if j is not None else z.mean(1)
            row[side+'_volts']=analyse(voltage,48000,645.5)
            y=row[side]=analyse(pa,48000,645.5)
            y['error_dB']={f:y[f]-mic[side][f] for f in ['H8_H4_dB','H12_H4_dB','depth_dB']}
        air['drive'+str(k)]=row
        pcm=np.rint(z*(30000/peak)).astype('<i2')
        with wave.open(str(root/f'rail-W4-{k}.wav'),'wb') as w:
            w.setparams((2,2,48000,len(z),'NONE','not compressed'))
            w.writeframes(pcm.tobytes())
        with wave.open(str(root/f'rail-W4-{k}.wav')) as w:
            assert (w.getnchannels(),w.getframerate(),w.getnframes())==(2,48000,216000)
            decoded=np.frombuffer(w.readframes(w.getnframes()),'<i2').reshape(-1,2)
            assert np.max(np.abs(decoded-z*(30000/peak)))<=.50001
        print('air',k,np.round([row['upper_pct'],row['L_volts']['H8_H4_dB'],*list(row['L'].values())[:4]],3))
    result=dict(windows=windows,mic=mic,rows=out,air=air,pcm_per_Pa=30000/peak)
    (root/'rail-harmonics.json').write_text(json.dumps(result,indent=2,allow_nan=False))
    (root/'rail-harmonics-data.js').write_text('const railHarmonics='+json.dumps(result,allow_nan=False)+';\n')
if __name__=='__main__':run()
