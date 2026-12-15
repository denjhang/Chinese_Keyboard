"""Charge pump and release transient, same controls as clock-edge."""
from full import generate,root
import json
nodes='F2 GD GB GQ HB CB CE CC CHBUS MELODY V9 LSP RSP'.split()
parts=json.loads((root.parent/'KDD3786.json').read_text(encoding='utf8'))['parts']
nominal=parts['C46']['params']['F']
assert nominal==1e-6
for name,scale,bv in [('pump',1,0),('pump-half',.5,0)]+[(f'pump-eb{v}',1,v) for v in (5,6,7)]:
    parts['Q43']['params']['BVEBO']=bv
    parts['C46']['params']['F']=scale*nominal
    deck=generate(ms=180,step=4,parts=parts)
    assert '1.001m 1)' in deck
    deck=deck.replace('1.001m 1)','1.001m 1 40m 1 40.001m 0)')
    vectors=' '.join('v('+n+')' for n in nodes)
    lines=[]
    for line in deck.splitlines():
        if line.startswith('linearize '):line='linearize '+vectors
        if line.startswith('wrdata '):line=f'wrdata {name}.dat '+vectors
        lines.append(line)
    (root/(name+'.cir')).write_text('\n'.join(lines)+'\n',encoding='ascii')
