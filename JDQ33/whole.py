"""Experimental integrated JDQ33 deck. No synthetic clock, divider or regulator voltage sources."""
from pathlib import Path
import os,sys,re,csv,json,tempfile,subprocess
os.chdir(Path(__file__).resolve().parent)
sys.path.insert(0,str(Path('../SDQ-1').resolve()))
from spice import exe,np,flags
def build(key=17,tone=1,bass=False,meter=3,style=0):
    from signalpath import path
    from coupled import joined
    parts={}
    models=[]
    def add(lines,board=1):
        for line in lines.splitlines():
            if not line:continue
            if line.startswith('.model'):
                if board==2 and line.startswith('.model N '):line=line.replace('.model N ','.model N2 ')
                models.append(line);continue
            if line.startswith('.'):continue
            ref,*fields=line.split()
            if ref in ['Vreg','Vy16','Vy17','Rdummy','E8','E6','E10'] or (board==2 and ref in ['Vbat','R47']):continue
            pins=3 if ref.startswith('Q') else 2
            if board==2:
                ref=ref[0]+'2_'+ref[1:]
                shared={'0':'0','vcc':'vcc','y16':'c10','y17':'c8','level':'level'}
                fields[:pins]=[shared.get(n,'r_'+n) for n in fields[:pins]]
                if fields[-1]=='N':fields[-1]='N2'
            else:
                fields[:pins]=[{'sig6':'c6','sig8':'c8','sig10':'c10'}.get(n,n) for n in fields[:pins]]
            assert ref not in parts,ref
            parts[ref]=fields
    add('\n'.join(path(key,tone).splitlines()[1:]))
    add('\n'.join(joined(meter,style).splitlines()[1:]),2)
    add("""R1 reg c1 5.6k
R2 reg b2 56k
R3 reg b1 56k
R4 reg c2 5.6k
C1 c1 b2 1u
C2 c2 b1 1u
Q1 c1 b1 0 N
Q2 c2 b2 0 N
C3 c2 lfo 4.7u
R5 lfo mod 3.3k
R6 mod c3 15k
C4 mod 0 1u
R26 mod env 10k
C16 env 0 1u
R27 env b11 22k
R28 reg c11 2k
Q11 c11 b11 e11 N
R29 e11 0 510
R52 up speaker 390
R53 vcc snub 300
R54 snub speaker 15
C32 speaker up 22n
R55 vcc z8 2k
D2 0 z8 Z8
Q16 vcc z8 reg N
C33 reg 0 220u
R2_17 vcc z6 2k
D2_3 0 z6 Z6
Q2_8 vcc z6 r_reg N2
C2_10 r_reg 0 47u
C2_11 vcc 0 100u
C25 pre 0 100u
C27 input2 b12 33u
CBass c9 y7 4.7u
RBass y7 0 10k
CShunt y7 0 22n
R3_32 y7 d3 12k
Rcontact d3 top 1e12
.model Z8 D(BV=8.65 IBV=0.1m)
.model Z6 D(BV=6.6 IBV=1m)""")
    parts['Rcontact'][-1]='0.02' if bass else '1e12'
    parts['R49'][0]='pre'
    parts['R47'][:2]=['level','input2']
    parts['Rload'][1]='vcc'
    parts['R50']=['vcc','pre','2k']
    parts['RW3']=['out','b13','62k']
    parts['R51']=['up','anode','6.1']
    parts['D1'][0]='anode'
    for i in (12,13):
        del parts[f'Re{i}']
        parts[f'Q{i}'][2]='0'
    parts['C17'][0]='c11'
    parts['R35'][:2]=['c5','j11']
    parts['R39'][:2]=['c7','j12']
    parts['R36'][0]='c7'
    parts['R40'][0]='c9'
    return models,parts
def deck(models,parts,stop='65m'):
    lines=['JDQ33 integrated reconstruction, provisional',*models]
    lines+=[' '.join([k,*a]) for k,a in parts.items()]
    lines+=['.options method=gear reltol=0.0002','.ic '+' '.join(f'V({p}b{i})={0.68 if i%2 else 0}' for p,count in [('',10),('r_',6)] for i in range(1,count+1)),f'.tran 6u {stop} 0 6u','.end']
    return '\n'.join(lines)+'\n'
if __name__=='__main__':
    from spice import run,describe
    s=deck(*build())
    Path('whole.cir').write_text(s)
    describe(run(s,nodes='vcc speaker reg r_reg c4 c6 c8 c10 c11 c12 out r_heavy r_weak'))
