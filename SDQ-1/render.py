from spice import *
from concurrent.futures import ThreadPoolExecutor
import hashlib
cache=Path(os.getenv('TEMP',tempfile.gettempdir()))/('sdq-ng41-'+hashlib.sha256(source.encode()).hexdigest()[:10])
cache.mkdir(exist_ok=True)
def deck(i,h):
    s=re.sub(r'Rkey(\d+) keys (tap\d+) .*',lambda m:'Rkey'+m[1]+' keys '+m[2]+(' 0.01' if int(m[1])==i+1 else ' 1000000000000'),source)
    return s.replace('c5 k1 1000000000000','c5 k1 0.02').replace('c8 k1 0.02','c8 k1 1000000000000') if h else s
def edges(x,k,start=.017):
    z=x[k];t=x['time']
    a=t[1:][(z[1:]>1.6)&(z[:-1]<=1.6)&(t[1:]>start)]
    return a[np.r_[True,np.diff(a)>.0001]] if len(a) else a
def trial(job):
    i,h=job
    f=cache/f'{i}-{h}.npz'
    if not f.exists():
        x=run(deck(i,h),'650m' if i==5 else '49m','6u','c1 c4 c5 c8 vcc speaker')
        np.savez(f,**x)
    x=dict(np.load(f))
    stats=[]
    for k in ('c1','c4','c5','c8'):
        a=edges(x,k)
        stats.append((round(1/np.mean(np.diff(a)),2),round(np.std(np.diff(a))/np.mean(np.diff(a)),3)) if len(a)>1 else None)
    print(i,h,[(float(a[0]),float(a[1])) if a else '-' for a in stats],flush=True)
if __name__=='__main__':
 jobs=[(i,h) for i in [0,14,28,5]+[i for i in range(29) if i not in (0,5,14,28)] for h in range(2)]
 list(ThreadPoolExecutor(3).map(trial,jobs))

