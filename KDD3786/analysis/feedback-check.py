"""SK21. Compare explicit SPICE divider with star-reduced in-circuit MNA."""
import json
from pathlib import Path
import numpy as np
root=Path(__file__).resolve().parent
run=json.loads((root/'feedback-run.json').read_text())
fs=run['opt']['rate']
path=root.parent/'spice/feedback.dat'
labels=path.open().readline().split()
ref=np.loadtxt(path,skiprows=1).T
assert ref.shape==(len(labels),50001)
def node(n):return ref[labels.index('v('+n+')')]
def rms(x):return float(np.sqrt(np.mean(x**2)))
def rises(x):return np.flatnonzero((x[1:]>4.5)&(x[:-1]<=4.5))+1
def spectrum(x):
    a=abs(np.fft.rfft((x-x.mean())*np.hanning(len(x)),4*fs))
    return float(240+a[240:10400].argmax())/4
out={}
for row in run['results']:
    n=dict(zip(row['fields'],np.fromfile(root/('feedback-'+row['tag']+'.bin'),'<f4').astype(float).reshape(-1,8).T))
    clip=slice(fs//10,fs*9//10)
    times=rises(n['F1'][clip])/fs
    freq=(len(times)-1)/(times[-1]-times[0])
    spans=1/np.diff(times)
    l=n['V9']-n['LSP']
    r=n['V9']-n['RSP']
    res=dict(F1_Hz=freq,F1_cycle_p10_p90_Hz=np.percentile(spans,[10,90]).tolist(),
             DIV_min_max_V=[float(n['DIV'][clip].min()),float(n['DIV'][clip].max())],
             mix_peak_Hz=spectrum((l+r)[clip]/2),melody_peak_Hz=spectrum(n['MELODY'][clip]))
    print(row['tag'],res)
    if row['tag']=='physical':
        a,b,c=[x['ohm'] for x in json.loads((root.parent/'KDD3786.json').read_text(encoding='utf8'))['feedback2A']['branches'][1:]]
        mid=(node('osc')/a+node('div')/c)/(1/a+1/b+1/c)
        err=float(np.max(abs(mid-node('mid3'))))
        assert err<1e-5
        checks=dict(MID3_max_error_V=err,ng_edges=len(rises(node('clk1'))),wasm_edges=row['edges'][0])
        assert abs(checks['ng_edges']-checks['wasm_edges'])<=2
        for name,signal in [('v9,lsp',l),('v9,rsp',r),('div',n['DIV']),('melody',n['MELODY'])]:
            ng=rms(node(name)[500:-1])
            wasm=rms(signal[48:4800])
            checks[name]=dict(ng=ng,wasm=wasm,dB=20*np.log10(wasm/ng))
            assert abs(checks[name]['dB'])<.3
        print(checks)
        res['first_100ms']=checks
    out[row['tag']]=res
(root/'feedback-check.json').write_text(json.dumps(out,indent=2,allow_nan=False))
