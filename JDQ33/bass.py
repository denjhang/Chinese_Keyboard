"""Board 3 accompaniment contact. Keep the melody-only decks unchanged."""
from cross import *
import csv
branch="""E9 bass 0 c9 0 1
CBass bass Y7 4.7u
RBass Y7 0 10k
CShunt Y7 0 22n
R3_32 Y7 D3 12k
Rcontact D3 top 0.02
"""
def attach(s):
    return s.replace('RW4a top',branch+'RW4a top')
def make(n):
    return attach(path(n//5+1,n%5))
def stored(n,second):
    return name(dialect(make(n)) if second else make(n))
def solve(n):
    p=stored(n,False)
    if not p.exists():
        z=run(make(n),nodes='vcc speaker c4 c6 c8 c10')
        assert z['time'][-1]>.06499
        np.savez(p,**z)
    print('ng',n,flush=True)
def lt_batch(start):
    ids=range(start,start+10)
    if all(stored(n,True).exists() for n in ids):return
    with tempfile.TemporaryDirectory(prefix='jdq33-') as d:
        p=Path(d)/'bass.cir'
        p.write_text(attach(batch(start,start+9)))
        hidden([str(lt),'-b',str(p)],p.parent)
        if not p.with_suffix('.raw').exists():raise ValueError(p.with_suffix('.log').read_text(errors='replace')[:1000])
        x=readraw(p.with_suffix('.raw'))
        parts=np.split(np.arange(len(x['time'])),np.where(np.diff(x['time'])<0)[0]+1)
        assert len(parts)==len(ids)
        for n,j in zip(ids,parts):
            z={k:a[j] for k,a in x.items()}
            assert z['time'][-1]>.06499
            np.savez(stored(n,True),**z)
            print('LT',n,flush=True)
def compute():
    Path('bass-LTspice.cir').write_text(attach(batch(0,159)))
    Path('bass.cir').write_text(make(71))
    order=list(dict.fromkeys([70,0,150,80,*range(0,160,10)]))
    with concurrent.futures.ThreadPoolExecutor(2) as a,concurrent.futures.ThreadPoolExecutor(2) as b:
        ltjobs=[a.submit(lt_batch,n) for n in order]
        ngjobs=[b.submit(solve,k) for n in order for k in range(n,n+10)]
        for j in concurrent.futures.as_completed(ngjobs+ltjobs):j.result()
def publish_bass():
    result=[];bank=[];fit=[];analysis=[]
    anchors=[1,5,9,13,17,21,25,29,32]
    for n in range(160):
        k,v=n//5+1,n%5
        f,_,e,r,y=extract(np.load(stored(n,False)),2)
        g,_,le,lr,ly=extract(np.load(stored(n,True)),2)
        freq=max(abs(np.array(g)/f-1))*100
        rms=abs(ly.std()/y.std()-1)*100
        fft=abs(np.fft.rfft(y))/128
        result.append([k,v+1,f[0],f[3],g[3],y.std(),ly.std(),freq,rms,e,le,fft[1],fft[2],fft[4]])
        data=np.round(y,7).tolist()
        bank.append([f[3],data])
        if k in anchors:fit.append([k,v,data])
    np.savetxt('bass.csv',result,delimiter=',',fmt='%.9g',header='key,voice,master,ngHz,ltHz,ngRMS,ltRMS,freqPct,rmsPct,ngPeriodPct,ltPeriodPct,H1,H2,H4',comments='')
    print('bass',np.max(np.array(result)[:,7:11],axis=0))
    assert all(max(z[7],z[9],z[10])<1 and z[8]<10 and z[5]>.01 for z in result)
    Path('bass-bank.js').write_text('globalThis.bass33='+json.dumps(dict(bank=bank,fit=fit,branch=branch),separators=(',',':'))+';\n')
if __name__=='__main__':
    compute()
    publish_bass()
