from rhythm import *
import json,csv,concurrent.futures
root=Path('rhythm')
def burst(kind,f=390.66,width=.017):
    # K7 selects heavy/weak decoder pulse. Inactive gates idle at +9.
    def gate(port,i):
        if kind==i:return f'V{port} {port} 0 PULSE(9 0.12 5m 5u 5u {width} 1)'
        return f'V{port} {port} 0 9'
    def wave(port,hz):
        return f'V{port} {port} 0 PULSE(0.06 5.93 0 2u 2u {.5/hz-2e-6} {1/hz})'
    return f"""JDQ33 K7 {kind}, Y17 {f} Hz
Vbat vcc 0 9
Vreg reg 0 6
.model N NPN(IS=1e-14 BF=105 VAF=70 CJE=12p CJC=5p TF=5n)
.model D D(IS=5e-10 N=1.3)
{gate('j3',0)}
{gate('j5',1)}
{gate('j8',2)}
{wave('y16',f/2)}
{wave('y17',f)}
R28 j3 g14 20
D8 e14 g14 D
C12 c14 a 22n
C13 a b 22n
C14 b b14 22n
R29 a e14 20k
R30 b e14 20k
Q14 c14 b14 e14 N
R31 c14 mix 51k
R32 b14 c14 1meg
R33 reg c14 20k
R34 reg e14 24k
C16 e14 0 3.3u
R35 j5 g15 270
D9 e15 g15 D
R36 y16 b15 150k
R37 mix c15 150k
R38 c15 b15 1meg
R39 reg c15 20k
R40 reg e15 24k
C17 e15 0 2.2u
Q15 c15 b15 e15 N
R41 j8 g16 620
D10 e16 g16 D
R42 y17 b16 150k
R43 mix c16 300k
R44 c16 b16 1meg
R45 reg c16 20k
R46 reg e16 51k
C18 e16 0 2.2u
Q16 c16 b16 e16 N
C15 mix j9 1u
R4W2a j9 level 2500
R4W2b level 0 2500
R47 level 0 20k
Rdummy speaker 0 8
.options method=gear reltol=0.0002
.tran 12u 145m 0 12u
.end
"""
def check(kind,f=390.66,second=False):
    x=simulate(burst(kind,f),'c14 c15 c16 j9 level',second)
    y=np.interp(np.arange(0,.145,1/48000),x['time'],x['j9'])
    print(kind,second,np.round([np.ptp(y[j:j+240]) for j in range(0,len(y),240)],3),flush=True)
    if kind==0:
        z=np.interp(np.arange(0,.145,1/48000),x['time'],x['c14'])
        print(z.min(),z.max(),z[240:2160:48].round(2))
if __name__=='__main__':
 for i in range(3):check(i)
