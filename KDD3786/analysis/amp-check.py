"""Compare the explicit ngspice divider against the H5 panel in two builds."""
import numpy as np,json
from pathlib import Path
root=Path(__file__).resolve().parent
rows=json.loads((root/'amp-build.json').read_text())
assert len(rows)==9
out={}
for name,stem in [('drawing','gate-reference'),('both','amp-both')]:
    wasm=next(r for r in rows if r['amp']==name and r['load']=='resistor')
    filename=root.parent/'spice'/(stem+'.dat')
    with filename.open() as f:labels=f.readline().lower().split()
    a=np.loadtxt(filename,skiprows=1)
    assert a.shape==(50001,len(labels)) and np.allclose(a[:,0],np.arange(50001)/100000)
    def volts(k):return a[:,labels.index('v('+k+')')]
    l,r=[volts('v9')-volts(k) for k in ['lsp','rsp']]
    hann=np.hanning(1600)
    phase=hann*np.exp(-2j*np.pi*645*np.arange(1600)/100000)
    def depth(x):
        windows=np.lib.stride_tricks.sliding_window_view(x,1600)[9200:39200:200]
        amp=abs((windows-windows.mean(axis=1,keepdims=True))@phase)
        low,high=np.percentile(amp,[10,90])
        return float(20*np.log10(high/low))
    ref=[depth(x) for x in [volts('mo'),volts('linput'),l,(l+r)/2]]
    rms=[float(np.sqrt(np.mean(x[10000:40000]**2))) for x in (l,r)]
    errors=20*np.log10(np.array(wasm['rms_V'])/rms)
    out[name]=dict(ng_depth_dB=ref,ng_rms_V=rms,ng_left_W=rms[0]**2/8,
                   rms_error_dB=errors.tolist(),depth_error_dB=(wasm['depth_dB']-np.array(ref)).tolist())
    print(name,out[name])
    assert np.max(abs(errors))<.3
    assert max(abs(e) for e in out[name]['depth_error_dB'])<.3
assert out['both']['ng_depth_dB'][3]>out['drawing']['ng_depth_dB'][3]
(root/'amp-check.json').write_text(json.dumps(out,indent=2,allow_nan=False))
