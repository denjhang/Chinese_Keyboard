from rhythm import *
import json,concurrent.futures
def timing(m,b):
    w=round((60/b-.096)/.00595,4)
    return clock(m,w,round(60/b*14+1,4),'400u').replace('C2 c2 b1 10u','C2 c2 b1 15u')
def series(x):
    hits=[]
    for key in ['heavy','weak']:
        down=events(x,key,3,True)
        up=events(x,key,3)
        for t in down:
            tail=up[up>t]
            if len(tail) and tail[0]-t>.002:hits.append((float(t),key,float(tail[0]-t)))
    return sorted(hits)
def test(pair):
    m,b=pair
    s=timing(m,b)
    data=[]
    for ltflag in [False,True]:
        p=Path('rhythm')/f'{m}-{b}-{"lt" if ltflag else "ng"}.cir'
        p.parent.mkdir(exist_ok=True)
        raw=dialect(s,nodes) if ltflag else s
        file=p.with_suffix('.json')
        if p.exists() and p.read_text()==raw and file.exists():
            hits=json.loads(file.read_text())
        else:
            a=simulate(s,nodes,ltflag)
            assert a['time'][-1]>60/b*13
            hits=series(a)
            file.write_text(json.dumps(hits))
            p.write_text(raw)
        bpm=60/np.mean(np.diff([r[0] for r in hits[1:]]))
        width=np.median([r[2] for r in hits])
        seq=''.join('H' if r[1]=='heavy' else 'w' for r in hits)
        print(m,b,ltflag,round(bpm,3),round(width,5),seq,flush=True)
        assert len(seq)>=m*3 and seq==('H'+'w'*(m-1))* (len(seq)//m)+('H'+'w'*(m-1))[:len(seq)%m],seq
        assert abs(bpm/b-1)<.02
        data.append([bpm,width])
    assert abs(data[0][0]/data[1][0]-1)<.01
    assert abs(data[0][1]/data[1][1]-1)<.10
    return [m,b,*data[0],*data[1]]
if __name__=='__main__':
 with concurrent.futures.ThreadPoolExecutor(3) as pool:
    rows=list(pool.map(test,[(m,b) for b in (112,88,152) for m in (2,3,4)]))
 np.savetxt('meter.csv',rows,delimiter=',',header='meter,setBpm,ngBpm,ngWidthSeconds,ltBpm,ltWidthSeconds',comments='')
