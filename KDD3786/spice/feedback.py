"""Use explicit 3R6, 3R7, 3R8 nodes. No star reduction in the SPICE reference."""
from full import generate,root
import json
board=json.loads((root.parent/'KDD3786.json').read_text(encoding='utf8'))
parts=board['parts']
for r in board['feedback2A']['branches']:
    parts[r['id']]=dict(nets=r['nets'],params=dict(ohm=r['ohm']))
deck=generate(parts=parts,ms=100,step=4)
deck=''.join(s.rstrip()+' v(mid3) v(osc) v(f4) v(melody)\n' if s.startswith(('linearize ','wrdata ')) else s for s in deck.splitlines(True))
(root/'feedback.cir').write_text(deck.replace('full.dat','feedback.dat'),encoding='ascii')
