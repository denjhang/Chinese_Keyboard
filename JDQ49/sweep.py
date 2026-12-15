from research import *
import json,hashlib
from concurrent.futures import ThreadPoolExecutor,as_completed
root=Path('active')
root.mkdir(exist_ok=True)
rc=np.loadtxt('timing.csv',delimiter=',')
def setting(k):
    f=440*2**((k-33)/12)
    a=rc[rc[:,0]==(k<12)]
    assert 1/a[0,2] <= 1/(4*f) <= 1/a[-1,2],('RC range',k)
    r=np.interp(1/(4*f),1/a[:,2],a[:,1])
    return f,float(r)
def one(k,second):
    f,r=setting(k)
    duration=.024+8/f
    deck=circuit(r,k<12,duration=duration,full=True)
    tag=hashlib.sha256(deck.encode()).hexdigest()
    prefix=root/('%02d'%k)
    name=prefix.with_suffix('.lt.npz' if second else '.ng.npz')
    if not os.getenv('JDQ49_FRESH') and name.exists() and str(np.load(name)['tag'])==tag:return
    if not second:prefix.with_suffix('.cir').write_text(deck)
    x=simulate(deck,k<12,second,'y0 y1 y2 y3 out0 out1 out2 out3')
    t=x['time']
    assert t[-1]>=duration*.9999 and np.all(np.diff(t)>=0)
    fs=[hz(t,x['c'+str(i)],.012) for i in range(2,7 if k<12 else 9,2)]
    assert min(fs)>0,(k,fs)
    # Eight full fundamental cycles include four suboctave cycles.
    grid=np.linspace(duration-8/fs[2],duration,8192,endpoint=False)
    traces={n:np.interp(grid,t,x[n]) for n in ['y0','y1','y2','y3','out0','out1','out2','out3']}
    np.savez(name,**traces,hz=fs,tag=tag,r=r)
    print(k,'LT' if second else 'ng',round(fs[2],2),np.round([traces['y'+str(i)].std() for i in range(4)],3),flush=True)

if __name__=='__main__':
    order=list(dict.fromkeys([48,0,33,12,11,24]+list(range(49))))
    with ThreadPoolExecutor(3) as pool:
        jobs=[pool.submit(one,k,second) for k in order for second in [False,True]]
        for j in as_completed(jobs):
            try:j.result()
            except Exception as e: print('FAILED',repr(e),flush=True)
    assert all(j.exception() is None for j in jobs)
