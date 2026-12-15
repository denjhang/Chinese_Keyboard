from signalpath import *
import hashlib,os,tempfile,json,concurrent.futures
cache=Path(tempfile.gettempdir())/'jdq33-transients'
cache.mkdir(exist_ok=True)
def name(s):
    return cache/(hashlib.sha256(s.encode()).hexdigest()+'.npz')
def solve(job):
    k,i=job
    s=path(k,i)
    out=name(s)
    if not out.exists():
        a=run(s,nodes='vcc speaker c4 c6 c8 c10')
        assert a['time'][-1]>.064999
        np.savez(out,**a)
    print(k,i,flush=True)
if __name__=='__main__':
    jobs=[(k,i) for k in dict.fromkeys([17,1,32,15,9,25,*range(1,33)]) for i in range(5)]
    with concurrent.futures.ThreadPoolExecutor(3) as pool:
        list(pool.map(solve,jobs))
