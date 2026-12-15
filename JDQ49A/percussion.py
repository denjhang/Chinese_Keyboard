from research import *
import json,base64
s="""JDQ49A percussion reconstruction, test 1u/15k trigger
Vreg reg 0 5
Vbat vcc 0 12
Rdummy speaker 0 8
.model N NPN(IS=1e-14 BF=105 VAF=70 CJE=12p CJC=5p TF=5n)
Vhit trigger 0 PULSE(0 2.8 10m 20u 20u 2m 1)
Chit trigger pulse 1u
Rh pulse 0 15k
Dh pulse pin Dg
.model Dg D(IS=50n N=1.25)
Rin pin tc 10k
Rbias tc 0 25k
C1 col tc 47n
C2 tc base 47n
R1 col tr 51k
R2 tr base 51k
C3 tr 0 100n
Rc reg col 10k
Q1 col base 0 N
C4 col b 10u
Rb reg b 51k
Rg b 0 10k
Rk reg kick 2200
Re e 0 200
Ce e 0 4.7u
Q2 kick b e N
Rdrive pin gb 22k
Q3 gn gb 0 N
Rpull reg gn 10k
Q4 reg gn ge N
Rge ge 0 820
C5 ge x 10u
Rlim x b1 100k
R11 c1 b1 1meg
R12 c2 b2 1meg
R13 c3 b3 1meg
R14 reg c1 10k
R15 reg c2 10k
R16 reg c3 10k
Q5 c1 b1 0 N
Q6 c2 b2 0 N
Q7 c3 b3 0 N
C6 c1 b2 10n
C7 c2 b3 4700p
C8 c3 0 1000p
C9 c3 high 100u
Rout high 0 22k
.options method=gear reltol=0.0002
.tran 10u 350m 0 10u
.end
"""
def sample(deck,second):
    if second:
        with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as d:
            p=Path(d)/'drum.cir'
            p.write_text(deck.replace('.end','.options threads=1 plotwinsize=0\n.save V(kick) V(high)\n.end'))
            hidden([str(lt),'-b',str(p)],Path(d))
            a=readraw(p.with_suffix('.raw'))
    else:a=run(deck,nodes='vcc speaker kick high')
    t=a['time']
    assert t[-1]>.349
    grid=.01+np.arange(14400)/48000
    for n in ['kick','high']:
        x=np.interp(grid,t,a[n])-np.interp(.009,t,a[n])
        print(n,second,np.round([np.std(q) for q in np.array_split(x,10)],4),flush=True)
        yield x
if __name__=='__main__':
    Path('drum.cir').write_text(s)
    ng=list(sample(s,False));other=list(sample(s,True))
    r=[]
    for a,b in zip(ng,other):
        r.append(dict(ng=float(a.std()),lt=float(b.std()),rmsPct=100*float(abs(a.std()/b.std()-1))))
    print(r)
    Path('drum.json').write_text(json.dumps(r))
    np.save('drum.npy',ng)
