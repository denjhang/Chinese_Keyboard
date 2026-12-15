"""Generate explicit 2A SPICE checks using the candidate tap resistors."""
from full import generate,root
import json
data=json.loads((root.parent/'KDD3786.json').read_text(encoding='utf8'))
parts=data['parts']
for r in data['feedback2A']['branches']:
    parts[r['id']]=dict(nets=r['nets'],params=dict(ohm=r['ohm']))
for i,r in enumerate(data['feedback2A']['candidate']['ohms'],1):
    parts[f'RK{i}']['params']['ohm']=r
for k in (1,21,37):
    name=f'keys2a-{k}'
    deck=generate(parts=parts,key=k,ms=240,step=4)
    lines=[]
    for s in deck.splitlines():
        if s.startswith('linearize '):s='linearize v(clk1) v(f1) v(lsp) v(rsp) v(v9)'
        if s.startswith('wrdata '):s=f'wrdata {name}.dat v(clk1) v(f1) v(v9,lsp) v(v9,rsp)'
        lines.append(s)
    (root/(name+'.cir')).write_text('\n'.join(lines)+'\n',encoding='ascii')
