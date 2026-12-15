from rhythm import *
def runmode(mode,second):
    deck=rhythm(.5)
    if mode&1:deck=deck.replace('.ic','RK6a t14 t15 0.05\n.ic')
    if mode&2:deck=deck.replace('.ic','RK6b t13 b3 1000\n.ic')
    if not second:Path(f'K6-{mode}.cir').write_text(deck)
    x=simulate(deck,True,second,'t15 t13 t11 t14')
    t=x['time']
    v=x['c2']
    rows=[]
    for idx in np.flatnonzero((v[:-1]>2)&(v[1:]<2)):
        ts=t[idx]
        if ts<.3 or ts>5.95:continue
        j=np.searchsorted(t,ts+.002)
        q=[int(x['c'+str(i)][j]>2) for i in range(3,7)]
        u=[round(float(x['t'+str(i)][j]),4) for i in (15,13,11,14)]
        rows.append([round(float(ts),6),q,u])
    pins=[[p for p,y in zip([15,13,11,14],u) if y>.35] for _,q,u in rows]
    print(mode,second,pins[:10],flush=True)
    return dict(mode=mode,lt=second,rows=rows,pins=pins)
if __name__=='__main__':
    records=[runmode(m,b) for m in (2,3,1,0) for b in [False,True]]
    Path('matrix.json').write_text(json.dumps(records))
    for a,b in zip(records[::2],records[1::2]):assert a['pins']==b['pins']
