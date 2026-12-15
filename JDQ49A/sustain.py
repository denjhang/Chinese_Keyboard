"""Use a longer independent time window to build sustained output tables."""
from sweep import *
def later(k):
    f,r=setting(k)
    end=.205+8/f
    deck=circuit(r,k<19,duration=end,full=True)
    tag=hashlib.sha256(deck.encode()).hexdigest()
    path=root/f'{k:02d}.late.npz'
    if not os.getenv('JDQ49A_FRESH') and path.exists() and str(np.load(path)['tag'])==tag:return
    x=simulate(deck,k<19,False,'y0 y1 y2 y3 out0 out1 out2 out3')
    t=x['time']
    assert t[-1]>=end*.99999 and np.all(np.diff(t)>=0)
    h=[hz(t,x['c'+str(i)],.10) for i in range(2,7 if k<19 else 9,2)]
    assert min(h)>0 and np.max(abs(h[0]/np.array(h)/2**np.arange(len(h))-1))<.01
    grid=np.linspace(end-8/h[2],end,8192,endpoint=False)
    data={n:np.interp(grid,t,x[n]) for n in ['y0','y1','y2','y3','out0','out1','out2','out3']}
    np.savez(path,tag=tag,hz=h,**data)
    print(k,round(h[2],2),np.round([data['y'+str(i)].std() for i in range(4)],4),flush=True)
if __name__=='__main__':
    order=list(dict.fromkeys([33,48,0,11,12]+list(range(49))))
    with ThreadPoolExecutor(3) as pool:
        for _ in pool.map(later,order):pass
