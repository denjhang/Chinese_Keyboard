"""Keep adaptive time points, since a linearized grid can miss the reset."""
from full import root, generate
nodes='v(clk3) v(reset) v(s1) v(s2) v(trig) v(chg) v(v9)'
lines=[]
for s in generate(key=0,mode=1,style=5,ms=450,step=8,knobs=(70,70,75,100,85)).splitlines():
    if s.startswith('tran '):lines.append('save '+nodes)
    if s.startswith('linearize '):continue
    if s.startswith('wrdata '):s='wrdata reset-pulse.dat '+nodes
    lines.append(s)
(root/'reset-pulse.cir').write_text('\n'.join(lines)+'\n',encoding='ascii')
