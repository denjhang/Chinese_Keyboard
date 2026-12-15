from rhythm import *
x=simulate(rhythm(.5),True,False,'t15 t13 t11 t14')
t=x['time']
v=x['c2']
events=np.flatnonzero((v[:-1]>2)&(v[1:]<2))
rows=[]
for idx in events:
    ts=t[idx]
    if ts<.3 or ts>5.95:continue
    j=np.searchsorted(t,ts+.002)
    q=[int(x['c'+str(i)][j]>2) for i in range(3,7)]
    u=[round(float(x['t'+str(i)][j]),4) for i in (15,13,11,14)]
    rows.append([round(float(ts),6),q,u])
print(rows[:8],flush=True)
Path('decode.json').write_text(json.dumps(rows))
