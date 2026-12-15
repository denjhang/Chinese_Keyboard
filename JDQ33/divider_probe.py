"""Diagnostic only. Test changes to coupling on the loaded integrated deck."""
from whole import build,deck,np
from spice import run
import sys
gain='--gain' in sys.argv
reverse='--reverse' in sys.argv
for cap in ([0.01,0.1,0.3,2,5,10,20] if reverse else [20,30,40,50,60,70,110,150] if gain else [1000,1200,1500,1800,2200,2700,3300,4700]):
    m,p=build()
    if reverse:
        m.append(m[0].replace(' N ',' ND ').replace('BF=90','BF=90 BR='+str(cap)))
        for i in range(5,11):p['Q'+str(i)][3]='ND'
    elif gain:
        m.append(m[0].replace(' N ',' ND ').replace('BF=90','BF='+str(cap)))
        for i in range(5,11):p['Q'+str(i)][3]='ND'
    else:
        for k in ['C10','C13']:p[k][2]=str(cap)+'p'
    x=run(deck(m,p,'15m'),nodes='vcc speaker c4 c6 c8 c10')
    print(cap,[int(np.sum((x['time'][1:]>.005)&(x[k][1:]>=2)&(x[k][:-1]<2))) for k in ['c4','c6','c8','c10']],flush=True)
