"""JDQ33 board 2. J15 driven from J14, J13 or ground by K8/9."""
from pathlib import Path
import sys,tempfile
sys.path.insert(0,str(Path('../SDQ-1').resolve()))
from spice import np,run
from ltcheck import lt,hidden,readraw
def clock(meter=4,speed=50,stop=7,step='250u'):
    mode={2:'c4',3:'c6',4:'0'}[meter]
    return f"""JDQ33 board 2 meter {meter} speed {speed}k
Vbat vcc 0 9
.model N NPN(IS=1e-14 BF=100 VAF=70 CJE=12p CJC=5p TF=5n)
.model D D(Is=5e-10 N=1.3)
.model LED D(Is=1e-18 N=2)
R1 vcc c1 10k
R2 vcc b2 27k
R4W3 vcc w {speed}k
R3 w b1 12k
R4 vcc c2 2k
C1 c1 b2 1u
C2 c2 b1 10u
Q1 c1 b1 0 N
Q2 c2 b2 0 N
C3 c2 f1 1n
R5 vcc f1 3k
R6 f1 c3 6.8k
R7 f1 c4 6.8k
R8 c3 b4 51k
R9 c4 b3 51k
C4 c3 b4 1n
C5 c4 b3 1n
Q3 c3 b3 0 N
Q4 c4 b4 0 N
C6 c4 f2 1n
R10 vcc f2 3k
R11 f2 c5 6.8k
R12 f2 c6 6.8k
R13 c5 b6 51k
R14 c6 b5 51k
C7 c5 b6 1n
C8 c6 b5 1n
Q5 c5 b5 0 N
Q6 c6 b6 0 N
RK89 {mode} j15 0.02
C9 j15 b7 1n
R15 b7 0 20k
Q7 c7 b7 0 N
R16 vcc c7 20k
D1 c3 c7 D
D2 c5 c7 D
D4 gate c3 D
D5 gate c5 D
D6 b9 c2 D
D7 b12 c2 D
R18 vcc gate 39k
R19 gate b9 20k
R20 gate b11 20k
R21 b11 0 20k
R22 vcc c9 24k
Q9 c9 b9 b10 N
Q10 heavy b10 0 N
R23 vcc heavy 10k
R24 lamp heavy 510
Dled vcc lamp LED
Q11 b12 b11 0 N
R25 vcc b12 51k
R26 vcc c12 24k
Q12 c12 b12 b13 N
R27 vcc weak 10k
Q13 weak b13 0 N
Rdummy speaker 0 8
.options method=gear reltol=0.0002
.ic V(b1)=0.68 V(b2)=0 V(b3)=0.68 V(b4)=0 V(b5)=0.68 V(b6)=0
.tran {step} {stop} 0 {step}
.end
"""
def simulate(s,nodes,second=False):
    if not second:return run(s,nodes='vcc speaker '+nodes)
    with tempfile.TemporaryDirectory(prefix='jdq33-') as d:
        p=Path(d)/'rhythm.cir'
        p.write_text(dialect(s,nodes))
        proc=hidden([str(lt),'-b',str(p)],p.parent)
        if proc.returncode or not p.with_suffix('.raw').exists():raise ValueError(p.with_suffix('.log').read_text(errors='replace')[:1000])
        return readraw(p.with_suffix('.raw'))
def dialect(s,nodes):
    return s.replace('.end','.options threads=1 plotwinsize=0\n.save '+' '.join('V('+n+')' for n in nodes.split())+'\n.end')
def events(a,node,threshold=3,low=False):
    y=a[node];t=a['time']
    ix=np.where((y[:-1]>threshold)&(y[1:]<=threshold) if low else (y[:-1]<threshold)&(y[1:]>=threshold))[0]
    return t[ix]+(t[ix+1]-t[ix])*(threshold-y[ix])/(y[ix+1]-y[ix])
nodes='c1 c2 c3 c4 c5 c6 c7 gate heavy weak'
if __name__=='__main__':
 for m in [4,2,3]:
    a=simulate(clock(m,50,4),nodes)
    for n in nodes.split():
        print(m,n,round(a[n].min(),2),round(a[n].max(),2),events(a,n,3,n in ['heavy','weak']).round(4)[:16],flush=True)
