from research import *
import json
s="""JDQ49 BG39 BG40 LFO
Vr reg 0 5
Vbat vcc 0 12
Rdummy speaker 0 8
.model N NPN(IS=1e-14 BF=105 VAF=70 CJE=12p CJC=5p TF=5n)
R133 reg c1 5100
R134 reg trim 62000
RW11 trim b2 23500
R135 reg b1 62000
R136 reg c2 5100
C61 c1 b2 1u
C62 c2 b1 1u
Q39 c1 b1 0 N
Q40 c2 b2 0 N
C63 c2 mod 47u
R137 mod out 1k
C64 out 0 1u
R5 out c1 68k
.ic v(b1)=0.68 v(b2)=0
.options method=gear reltol=0.0002
.tran 50u 1.2 0 50u
.end
"""
if __name__=='__main__':
    Path('lfo.cir').write_text(s)
    values=[]
    for second in (False,True):
        if second:
            with tempfile.TemporaryDirectory() as d:
                p=Path(d)/'lfo.cir'
                p.write_text(s.replace('.end','.options threads=1 plotwinsize=0\n.save V(c2) V(out)\n.end'))
                hidden([str(lt),'-b',str(p)],Path(d))
                a=readraw(p.with_suffix('.raw'))
        else:a=run(s,nodes='vcc speaker c2 out')
        values.append(hz(a['time'],a['c2'],.25))
        print(values,flush=True)
    assert min(values)>0 and abs(values[1]/values[0]-1)<.05
    Path('lfo.json').write_text(json.dumps(values))
