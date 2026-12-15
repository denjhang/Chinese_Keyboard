from measure import *
from ltcheck import hidden,lt,readraw
import re
def dialect(s):
    return s.replace('bypass=0','threads=1 plotwinsize=0').replace('.end','.save v(c4) v(c6) v(c8) v(c10) v(speaker)\n.end')
def batch(start,stop):
    s=dialect(path())
    s=re.sub(r'RK(\d+) reg (tap\d+) .*',lambda m:f'RK{m[1]} reg {m[2]} {{if(abs(floor(idx/5)-{int(m[1])-1})<0.1,0.02,1e12)}}',s)
    def voice(m):
        n=int(m[1])-2
        cond='mode<1.5' if n==1 else f'abs(mode-{n})<0.1'
        return f'RK_{n+2} {m[2]} top {{if({cond},0.02,1e12)}}'
    s=re.sub(r'RK_(\d) (y\d+) top .*',voice,s)
    return s.replace('.tran',f'.step param idx {start} {stop} 1\n.param mode=idx-5*floor(idx/5)\n.tran')
def solve_lt(start,stop):
    ids=range(start,stop+1)
    outs=[name(dialect(path(n//5+1,n%5))) for n in ids]
    if all(p.exists() for p in outs):return
    with tempfile.TemporaryDirectory(prefix='jdq33-') as d:
        p=Path(d)/'cross.cir'
        p.write_text(batch(start,stop))
        hidden([str(lt),'-b',str(p)],p.parent)
        if not p.with_suffix('.raw').exists():raise ValueError(p.with_suffix('.log').read_text(errors='replace')[:1000])
        x=readraw(p.with_suffix('.raw'))
        parts=np.split(np.arange(len(x['time'])),np.where(np.diff(x['time'])<0)[0]+1)
        assert len(parts)==len(ids)
        for n,out,j in zip(ids,outs,parts):
            z={k:a[j] for k,a in x.items()}
            assert z['time'][-1]>.06499
            np.savez(out,**z)
            f,div,err,r,y=extract(z,n%5)
            print(n,round(f[0],3),round(err,3),round(y.std(),4),flush=True)
if __name__=='__main__':
    Path('JDQ33-LTspice.cir').write_text(batch(0,159))
    with concurrent.futures.ThreadPoolExecutor(2) as pool:
        list(pool.map(lambda i:solve_lt(i,i+9),[80,0,150,*[i for i in range(10,150,10) if i!=80]]))

