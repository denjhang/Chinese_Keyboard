from pathlib import Path
import numpy as np
root=Path(__file__).resolve().parent
def edge(t,x,up=False):
    j=np.flatnonzero(((x[:-1]>0)!=(x[1:]>0)) & ((x[1:]>0) if up else True))
    return t[j]-x[j]*np.diff(t)[j]/np.diff(x)[j]
for case in ['ripple','edge','c45']:
    prefix=root/('clock-'+case)
    deck=prefix.with_suffix('.cir').read_text()
    if case!='ripple':
        for k in [2,3,4,5,10,11,12,13]:
            line=next(s for s in deck.splitlines() if s.startswith(f'Aff{k} '))
            assert line.split()[2]==('dVCLK' if k<10 else 'dCLK1')
    a=np.loadtxt(prefix.with_suffix('.dat'),skiprows=1)
    t=a[:,0]
    clk=edge(t,a[:,1]-a[:,2]/2,True)
    assert len(clk)==99 and t[-1]>=.039999
    med=[]
    for i in range(4):
        x=a[:,3+i]-a[:,2]/2
        ref=clk[2**i-1::2**i]
        times=edge(t,x)
        assert len(times)==len(ref) and np.array_equal(edge(t,x,True),times[::2])
        ns=(times-ref)*1e9
        med.append(np.median(ns))
        if i==2:print(case,'F2 rise/fall median ns, p95 ns',np.median(ns[::2]),np.median(ns[1::2]),np.percentile(abs(ns),95))
        if i==2:assert (np.percentile(abs(ns),95)<100 if case=='c45' else np.percentile(abs(ns),95)>50000)
    print(case,np.round(med,2))
    if case=='ripple':assert min(np.diff(med))>20
    else:assert np.ptp(med)<10
