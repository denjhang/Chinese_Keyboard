import runpy
from pathlib import Path
import numpy as np

m=runpy.run_path(str(Path(__file__).with_name('contact-edges.py')))
data=m['load']('contact-edges')
for rate in (24000,48000):
    t=np.arange(rate*4.5)/rate
    x=np.sin(2*np.pi*645*t)+.3*np.cos(2*np.pi*1290*t)
    for start,end in data['gaps_ms']:
        x[round(rate*start/1000):round(rate*end/1000)]*=.05
    a=m['profile'](x,rate)
    b=m['profile'](3-2*x,rate)
    for f,row in a.items():
        for k,val in row['bands'].items():
            want=20*np.log10(.05) if k in ('release','gap') else 0
            np.testing.assert_allclose(val['each_dB'],want,atol=.01)
        assert m['compare'](a,b)[f]['p90_abs_dB']<1e-9
for run in data['runs'].values():
    for side in ('L','R'):
        r=run[side]
        assert m['compare'](r['wasm'],r['ngspice'])==r['solver_error']
        for f in ('645','1290'):
            assert np.shape(r['ngspice'][f]['curves_dB'])==(5,58)
print('PASS contact windows, DC, polarity, scale, 24/48 kHz, both differential outputs')
