"""Generate SK21 short reference runs for the K4 second pole."""
from full import generate,root
for tone,link in [(0,'BJ6'),(3,'BJ3'),(0,'PLUCK'),(0,'MELODY')]:
    name=f'cut-{link}'
    deck=generate(tone=tone,ms=35,step=4,knobs=(85,0,45,85,50),cuts=[link])
    extra=' v(pluck) v(mp) v(mo) v(t3) v(t6)'
    if link=='MELODY':extra+=' v(melody) v(w1_open) v(rinput) v(rin) v(rout)'
    deck=''.join(s.rstrip()+extra+'\n' if s.startswith(('linearize ','wrdata ')) else s for s in deck.splitlines(True))
    (root/(name+'.cir')).write_text(deck.replace('full.dat',name+'.dat'),encoding='ascii')
