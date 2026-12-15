"""Standalone ngspice check. Fixed supply and feedback are measured separately in the full model."""
import json,sys
from pathlib import Path
root=Path(__file__).resolve().parent
p=json.loads((root.parent/'KDD3786.json').read_text(encoding='utf8'))['parts']
key=int(sys.argv[1]) if len(sys.argv)>1 else 21
assert 0<=key<=37
lines=['KDD3786 keyboard oscillator - isolated DC boundaries','Vbias VS 0 5.99','Vfeedback DIV 0 .41','Vpress press 0 PWL(0 0 1m 0 1.001m 1 20m 1 20.001m 0)','Cinput CLK1 0 7p']
for i in ['R13','R14','R15','R16','R17','D13','Q12','Q13','C13']+[f'{k}{j}' for j in range(1,38) for k in ['RK','SK']]:
 part=p[i];d=part['params'];n=' '.join('0' if s=='G' else s for s in part['nets'])
 if i[0]=='R':lines.append(f"{i} {n} {d['ohm']}")
 if i[0]=='S':
  control='press' if i=='SK'+str(key) else '0'
  lines.extend([f'{i} {n} {control} 0 m{i}',f".model m{i} sw(ron={d['Ron']} roff={d['Roff']} vt=.5 vh=.01)"])
 if i[0]=='D':lines.extend([f'{i} {n} m{i}',f".model m{i} d(is={d['Is']} n={d['N']} bv={d['BV']})"])
 if i[0]=='Q':lines.extend([f'{i} {n} m{i}',f".model m{i} npn(is={d['Is']} bf={d['BF']} br={d['BR']} cje={d['Cbe']} cjc={d['Cbc']})"])
 if i=='C13':
  a,b=n.split()
  lines.extend([f"C13 {a} cint {d['F']}",f"Resr13 cint {b} {d['ESR']}"])
lines.extend(['.options method=gear reltol=1e-5','.control','op','print v(osc) v(b12) v(b13) v(key)','tran 1u 23m 0 1u','set wr_singlescale','set wr_vecnames','wrdata oscillator.dat v(clk1) v(key) v(press)','quit','.endc','.end'])
(root/'oscillator.cir').write_text('\n'.join(lines)+'\n',encoding='ascii')

