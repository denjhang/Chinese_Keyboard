"""Generate one 35 ms MNA reference per physical detent, without replacing archived datasets."""
from full import generate,root
for tone in range(6):
    name=f'k4-{tone+1}'
    deck=generate(tone=tone,ms=35,step=4,knobs=(85,0,45,85,50))
    nodes=' v(pick) v(bright) v(pluck) v(melody) v(t3) v(t6)'
    deck=''.join(s.rstrip()+nodes+'\n' if s.startswith(('linearize ','wrdata ')) else s for s in deck.splitlines(True))
    (root/(name+'.cir')).write_text(deck.replace('full.dat',name+'.dat'),encoding='ascii')
