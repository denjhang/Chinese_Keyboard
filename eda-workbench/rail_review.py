"""Nominal sensitivity study. No manufacturer SPICE models are inferred."""
import os,subprocess,tempfile,csv
from pathlib import Path
here=Path(__file__).resolve().parents[1]/'JDQ33'/'eda'
ng=Path(os.environ['LOCALAPPDATA'])/'ngspice-41'/'Library'/'bin'/'ngspice.exe'
rows=[]
with tempfile.TemporaryDirectory() as folder:
    for group,bv8,ib8,bv6,ib6,beta in [('original',8.65,'0.1m',6.6,'1m',90),('nominal',8.7,'20m',6.75,'5m',200),('low',8.265,'20m',6.6,'5m',200),('high',9.135,'20m',6.9,'5m',200)]:
        deck=f"""JDQ33 DC rail sensitivity only
V1 vin 0 9
R55 vin z8 2k
R17 vin z6 2k
D2 0 z8 Z8
D3 0 z6 Z6
Q16 vin z8 reg N
Q8 vin z6 r_reg N2
I1 reg 0 10.166m
I2 r_reg 0 0.175m
.model N NPN(IS=1e-14 BF={beta} VAF=70)
.model N2 NPN(IS=1e-14 BF={100 if group=='original' else beta} VAF=70)
.model Z8 D(BV={bv8} IBV={ib8})
.model Z6 D(BV={bv6} IBV={ib6})
.control
op
set wr_singlescale
wrdata review.dat v(reg) v(r_reg) @d2[id] @d3[id]
quit
.endc
.end
"""
        Path(folder,'review.cir').write_text(deck,encoding='ascii')
        result=subprocess.run([str(ng),'-b','review.cir'],cwd=folder,capture_output=True,check=True)
        data=Path(folder,'review.dat').read_text().split()
        a,b,c,d=map(float,data[-4:])
        rows.append([group,bv8,ib8,bv6,ib6,beta,round(a,4),round(b,4),round(-c*1e6,3),round(-d*1e6,3)])
        print(rows[-1])
with (here/'rail-sensitivity.csv').open('w',newline='') as f:
    w=csv.writer(f);w.writerow(['generic_model','BV8','IBV8','BV6','IBV6','BF_Q16','VREG_V','R_REG_V','D2_uA','D2_3_uA']);w.writerows(rows)
