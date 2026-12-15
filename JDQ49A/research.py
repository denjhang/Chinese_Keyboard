from pathlib import Path
import sys,os,tempfile
os.chdir(Path(__file__).resolve().parent)
sys.path.insert(0,str(Path('../SDQ-1').resolve()))
from spice import run,np
from ltcheck import lt,hidden,readraw

def circuit(r=22000, bass=False, scale=1, duration=.035, full=False):
    n=6 if bass else 8
    s=f"""JDQ49A active bank
Vbat vcc 0 12
Vreg reg 0 5
.model N NPN(IS=1e-14 BF=105 VAF=70 CJE=12p CJC=5p TF=5n)
.model Ge D(IS=50n N=1.25)
R1 reg c1 {5100 if bass else 3300}
R2 reg b1 15000
R3 reg b2 {r}
R4 reg c2 5600
C1 c1 b2 {scale*(33e-9 if bass else 10e-9)}
C2 c2 b1 {scale*(33e-9 if bass else 6.8e-9)}
Q1 c1 b1 0 N
Q2 c2 b2 0 N
"""
    for i in range(3,n,2):
        s+=f"""Cin{i} c{i-1} feed{i} 1000p
Rf{i} reg feed{i} 1k
Ra{i} feed{i} c{i} 3900
Rb{i} feed{i} c{i+1} 3900
Rx{i} c{i} b{i+1} 51k
Ry{i} c{i+1} b{i} 51k
Cx{i} c{i} b{i+1} 1000p
Cy{i} c{i+1} b{i} 1000p
Q{i} c{i} b{i} 0 N
Q{i+1} c{i+1} b{i+1} 0 N
"""
    if full:
        s+=outputs(n)
    s+='Rdummy speaker 0 8\n.options method=gear reltol=0.0002\n.ic '+' '.join(f'V(b{i})=0.68' for i in range(1,n,2))
    s+=' '+' '.join(f'V(b{i})=0' for i in range(2,n+1,2))
    return s+f'\n.tran 4u {duration} 0 4u\n.end\n'

def hz(t,y,start=.006):
    j=t>start
    a=y[j]
    if np.ptp(a)<.1:return 0
    a=a-(np.max(a)+np.min(a))/2
    i=np.flatnonzero((a[:-1]<0)&(a[1:]>=0))
    if len(i)<2:return 0
    e=t[j][i]-np.diff(t[j])[i]*a[i]/(a[i+1]-a[i])
    return float((len(e)-1)/(e[-1]-e[0]))

def simulate(s,bass=False,second=False,extra=''):
    nodes='vcc speaker c1 c2 c3 c4 c5 c6 '+('' if bass else 'c7 c8 ')+extra
    if not second:return run(s,nodes=nodes)
    with tempfile.TemporaryDirectory() as d:
        p=Path(d)/'jdqa.cir'
        p.write_text(s.replace('.end','.options threads=1 plotwinsize=0\n.save '+' '.join('V('+k+')' for k in nodes.split())+'\n.end'))
        hidden([str(lt),'-b',str(p)],Path(d))
        return readraw(p.with_suffix('.raw'))

def outputs(n):
    # Separate buffered test loads keep the four listening paths independent.
    s=""".model P PNP(IS=1e-7 BF=75 VAF=40)
.model NP NPN(IS=1e-13 BF=100 VAF=50)
R13 reg gate 20k
D48 gate c4 Ge
D49 gate c5 Ge
R14 gate soft 75k
C9 soft 0 4700p
R15 soft mix 51k
R7 c3 mix 100k
R28 mix 0 100k
"""
    if n==8:
        s+="""R25 reg gate2 20k
D50 gate2 c6 Ge
D51 gate2 c7 Ge
R26 gate2 low 75k
C13 low 0 10n
R27 low mix 51k
"""
    s+='Rmix1 c6 blend 47k\nRmix2 c3 blend 100k\nRmix3 mix blend 150k\n'
    s+='Rt1 c6 flute 100k\nRt2 soft flute 33k\nCt flute 0 2200p\n'
    for m,src in enumerate(['c6','gate','blend','flute']):
        s+=f"""Ebuf{m} in{m} 0 {src} 0 1
Rtop{m} in{m} w{m} 6000
Rbot{m} w{m} 0 4000
CinA{m} w{m} base{m} 4.7u
R146_{m} vcc base{m} 62k
R144_{m} base{m} 0 100k
Q44_{m} vcc base{m} em{m} N
R145_{m} em{m} 0 2400
C68_{m} em{m} ac{m} 22u
Rin{m} ac{m} d{m} 22k
Rfb{m} out{m} d{m} 39k
R147_{m} d{m} 0 10k
Q46_{m} drive{m} d{m} 0 N
R148_{m} vcc drive{m} 620
C74_{m} d{m} drive{m} 510p
Q45_{m} vcc drive{m} out{m} NP
Q47_{m} 0 drive{m} out{m} P
C72_{m} out{m} y{m} 2200u
Rload{m} y{m} 0 8
"""
    return s

if __name__=='__main__':
    for bass,r in [(False,22000),(False,180000),(True,68000),(True,150000)]:
        a=simulate(circuit(r,bass),bass)
        print(r,[(k,round(hz(a['time'],y),2),round(float(np.ptp(y)),2)) for k,y in a.items() if k.startswith('c')],flush=True)
