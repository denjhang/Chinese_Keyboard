"""Full board, open keyboard, free-running IC2. No external clock."""
from full import root,generate
import json
p=json.loads((root.parent/'KDD3786.json').read_text(encoding='utf8'))['parts']
assert p['IC3']['nets'][13]=='CLK3'
assert p['R63']['nets']==['TEMPO','CLK3']
assert p['C52']['nets']==['CLK3','G']
deck=generate(key=0,ms=400,step=10,knobs=(70,70,75,100,85),parts=p)
nodes='v(tempo) v(clk3) v(vib) v(me) v(v9) v(s0) v(s1)'
lines=[]
for s in deck.splitlines():
    if s.startswith('linearize '):s='linearize '+nodes
    if s.startswith('wrdata '):s='wrdata tempo_rc.dat '+nodes
    if s.startswith('tran '):s='tran 10u 400m 0 10u'
    lines.append(s)
(root/'tempo_rc.cir').write_text('\n'.join(lines)+'\n',encoding='ascii')
