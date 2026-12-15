from sweep import *
def edges(x,n):
    y=x[n];t=x['time']
    ix=np.where((y[1:]>=3)&(y[:-1]<3)&(t[1:]>.015))[0]
    return t[ix]+(t[ix+1]-t[ix])*(3-y[ix])/(y[ix+1]-y[ix])
def extract(x,i):
    a=[edges(x,n) for n in ['c4','c6','c8','c10']]
    f=[1/np.mean(np.diff(g)) for g in a]
    div=[4,2,8,4,4][i]
    g=a[int(np.log2(div))]
    t=x['time']
    assert t[-1]>.06499
    # Lock the centre time, avoiding key-dependent inclusion of the turn-on ramp.
    period=np.mean(np.diff(g))
    count=max(1,int(.014/period))
    start=.057-count*period/2
    ts=start+np.arange(count*256)*period/256
    sound=np.interp(ts,t,x['speaker']).reshape(count,256)
    y=np.roll(sound.mean(axis=0),round((start-g[-1])/period*256))
    y-=y.mean()
    return f,div,100*max(abs(np.diff(q)*f[0]/(2**m)-1).max() for m,q in enumerate(a)),np.std(sound),y
if __name__=='__main__':
 for k in [1,17,32,15,9,25]:
    for i in range(5):
        p=name(path(k,i))
        if p.exists():
            f,d,err,r,y=extract(np.load(p),i)
            print(k,i,*np.round(f,2),round(err,2),round(r,3),round(y.std(),3))
