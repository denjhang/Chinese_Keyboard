from research import *
from concurrent.futures import ThreadPoolExecutor
def calibrate(pair):
    bass,r=pair
    deck=circuit(r,bass,duration=.024 if bass else .014)
    if r<=180000:
        deck=deck.replace(' 4u\n.end',' 4u uic\n.end')
        for i in range(2,7 if bass else 9,2):deck=deck.replace(f' V(b{i})=0','')
    x=simulate(deck,bass)
    f=hz(x['time'],x['c2'],.002)
    print(bass,r,f,flush=True)
    return [bass,r,f]
if __name__=='__main__':
    with ThreadPoolExecutor(3) as pool:
        a=list(pool.map(calibrate,[(0,r) for r in (20000,25000,30000,40000,60000,90000,120000,145000,180000,210000,240000,270000,300000)]+[(1,r) for r in (65000,80000,110000,130000,150000)]))
    np.savetxt('timing.csv',a,delimiter=',',header='bass,r,hz')
