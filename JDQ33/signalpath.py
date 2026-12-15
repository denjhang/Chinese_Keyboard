from board import *
# The collector loads are buffered at the boundary between divider and voicing.
def path(key=17,tone=1,w=8700,trim=8000,cap=10.1):
    s=board(key,w,trim,cap).split('Rload')[0]
    s+='''E8 sig8 0 c8 0 1
E6 sig6 0 c6 0 1
E10 sig10 0 c10 0 1
C17 sig8 mix6 1u
R30 mix6 sig8 51k
C18 mix6 j9 4700p
R31 j9 y9 10k
C19 sig6 j10 4.7u
R32 j10 j10a 6.8k
R33 j10 0 10k
C20 j10a 0 10n
R34 j10a y10 20k
R35 sig8 0 39k
R36 sig10 j11 20k
R37 j11 0 9.1k
C21 j11 0 1000p
R38 j11 y11 4.7k
R39 sig8 0 39k
R40 sig8 j12 51k
R41 j12 0 5.1k
C22 j12 0 47n
R42 j12 y12 4.3k
C23 sig8 j13 4.7u
R43 j13 0 10k
R44 j13 0 20k
C24 j13 0 22n
R45 j13 y13 12k
'''
    for i in range(5):
        closed=i==tone or (tone==0 and i==1)
        s+=f'RK_{i+2} y{i+9} top {0.02 if closed else 1e12}\n'
    s+='''RW4a top vol 3k
RW4b vol 0 2k
R46 vol input 24k
C26 input b12 3.3u IC=-0.63
R47 b12 0 20k
Q12 c12 b12 e12 N
Re12 e12 0 330
R48 c12 b12 180k
C28 c12 b12 100p
R49 vcc c12 6.9k
C29 c12 b13 3.3u IC=3.4
Q13 drive b13 e13 N
Re13 e13 0 120
R50 out b13 62k
C30 drive b13 100p
R51 vcc up 6100
D1 up drive diode
.model diode D(IS=1e-12 N=1.2)
Q14 vcc up out NP
Q15 0 drive out PP
.model NP NPN(IS=1e-13 BF=110 VAF=50)
.model PP PNP(IS=1e-7 BF=75 VAF=40)
C31 out speaker 220u IC=4.5
Rload speaker 0 8
.options method=gear reltol=0.0001 bypass=0
.ic V(b3)=0.68 V(b5)=0.68 V(b7)=0.68 V(b9)=0.68
.tran 5u 65m 0 5u uic
.end
'''
    return s
nodes='vcc speaker c4 c6 c8 c10 vol b12 c12 b13 out'
if __name__=='__main__':
 from spice import describe
 for i in range(5):
    x=run(path(17,i),nodes=nodes)
    describe(x,.02)
    print(np.std(np.interp(np.arange(.02,.065,1/48000),x['time'],x['speaker'])),flush=True)
