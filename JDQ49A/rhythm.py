from research import *
import json
def rhythm(w,mode=0):
    s=f"""JDQ49A tempo and percussion trigger board
Vreg reg 0 5
Vbat vcc 0 12
Rdummy speaker 0 8
.model N NPN(IS=1e-14 BF=105 VAF=70 CJE=12p CJC=5p TF=5n)
.model GE D(IS=50n N=1.25)
R1 reg c1 5100
R2 reg b2 15k
R3 reg b1 {15000+47000*w}
R4 reg c2 1500
C1 c1 b2 2.2u
C2 c2 b1 10u
Q1 c1 b1 0 N
Q2 c2 b2 0 N
"""
    for i in [3,5]:
        s+=f"""Cin{i} c{i-1} feed{i} {4700 if i==3 else 1000}p
Rf{i} reg feed{i} 1k
Ra{i} feed{i} c{i} 3900
Rb{i} feed{i} c{i+1} 3900
Rx{i} c{i} b{i+1} 22k
Ry{i} c{i+1} b{i} 22k
Cx{i} c{i} b{i+1} 1000p
Cy{i} c{i+1} b{i} 1000p
Q{i} c{i} b{i} 0 N
Q{i+1} c{i+1} b{i+1} 0 N
"""
    for i,(pin,targets) in enumerate([(15,[4,5]),(13,[4,6]),(11,[3]),(14,[3,6])]):
        s+=f'Rpull{i} reg m{i} 10k\nCdiff{i} m{i} p{i} 1u\nRdec{i} p{i} 0 15k\nDout{i} p{i} t{pin} GE\nRterm{i} t{pin} 0 22k\n'
        for j in targets:s+=f'D{i}_{j} m{i} c{j} GE\n'
    return s+""".ic V(b1)=0.68 V(b2)=0 V(b3)=0.68 V(b4)=0 V(b5)=0.68 V(b6)=0
.options method=gear reltol=0.0002
.tran 200u 6 0 200u
.end
"""
def measure(w,second):
    deck=rhythm(w)
    a=simulate(deck,True,second,'t15 t13 t11 t14')
    t=a['time']
    rates=[hz(t,a[n],.15) for n in ['c2','c4','c6']]
    events={}
    for n in ['t15','t13','t11','t14']:
        v=a[n];idx=np.flatnonzero((v[1:]>.35)&(v[:-1]<=.35))
        events[n]=t[idx].round(5).tolist()
    print(w,second,rates,{n:q[:6] for n,q in events.items()},flush=True)
    return dict(w=w,lt=second,hz=rates,events=events)
if __name__=='__main__':
    Path('tempo.cir').write_text(rhythm(.5))
    result=[measure(w,b) for w in [.5,0,1,.25,.75] for b in (False,True)]
    Path('tempo.json').write_text(json.dumps(result,indent=2))
