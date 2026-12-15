"""JDQ-33 melody board. Key 1 = longest ladder, 32 = shortest."""
from pathlib import Path
import sys
sys.path.insert(0,str(Path('../SDQ-1').resolve()))
from spice import run,np
ladder=[2000,2000,2000,2200,2400,2700,2700,3000,3000,3300,3600,3900,3900,4300,4700,4700,5100,5600,5600,6200,6200,6800,7500,7500,8200,9100,9100,10000,10000,11000,12000]
def board(k=17,w=5000,trim=5000,cap=10,feed=1000,cc=1000):
    s=f"""JDQ33 melody key {k}
Vbat vcc 0 9
Vreg reg 0 8
.model N NPN(IS=1e-14 BF=90 VAF=70 CJE=12p CJC=5p TF=5n)
R7 reg c3 3.3k
R8 tap0 w 10k
RW1 w b4 {w}
RW2 reg t {trim}
R9 t b3 15k
R10 reg c4 5.6k
C5 c3 b4 {cap}n
C6 c4 b3 6.8n
Q3 c3 b3 0 N
Q4 c4 b4 0 N
"""
    for j in range(32):
        if j:s+=f'R3_{j} tap{j-1} tap{j} {ladder[j-1]}\n'
        s+=f'RK{32-j} reg tap{j} {0.02 if k==32-j else 1e12}\n'
    for m in range(3):
        a=5+2*m
        b=a+1
        r=11+5*m
        c=7+3*m
        s+=f"""C{c} c{a-1} f{m} {feed}p
R{r} reg f{m} 1k
R{r+1} f{m} c{a} 3.9k
R{r+2} f{m} c{b} 3.9k
R{r+3} c{a} b{b} 51k
R{r+4} c{b} b{a} 51k
C{c+1} c{a} b{b} {cc}p
C{c+2} c{b} b{a} {cc}p
Q{a} c{a} b{a} 0 N
Q{b} c{b} b{b} 0 N
"""
    return s+"""Rload vcc speaker 8
.options method=gear reltol=0.0001 bypass=0
.ic V(b3)=0.68 V(b5)=0.68 V(b7)=0.68 V(b9)=0.68
.tran 5u 65m 0 5u uic
.end
"""
def trial(k,**kwargs):
    return run(board(k,**kwargs),nodes='vcc speaker c3 c4 c5 c6 c7 c8 c9 c10')
if __name__=='__main__':
    from spice import describe
    for k in [17,1,32]:describe(trial(k),.01)

