from whole import build,deck,tempfile,Path,json,np
from ltcheck import lt,hidden,readraw

nodes='reg r_reg c4 c6 c8 c10 c11 speaker'.split()
with tempfile.TemporaryDirectory() as d:
    p=Path(d)/'whole.cir'
    p.write_text(deck(*build()).replace('.end','.options threads=1 plotwinsize=0\n.save '+' '.join('V('+n+')' for n in nodes)+'\n.end'))
    hidden([str(lt),'-b',str(p)],p.parent)
    x=readraw(p.with_suffix('.raw'))
    assert x['time'][-1]>=.064999
    t=np.linspace(.015,.065,25001)
    result={}
    for n in nodes:
        y=np.interp(t,x['time'],x[n])
        edges=t[1:][(y[:-1]<2)&(y[1:]>=2)]
        result[n]=dict(pp_V=float(np.ptp(y)),rising_2V_Hz=float(1/np.mean(np.diff(edges))) if len(edges)>2 else None)
    Path('whole-lt.json').write_text(json.dumps(result,indent=2))
    print(result)
