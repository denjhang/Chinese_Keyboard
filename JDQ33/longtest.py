from cross import *
def longdeck(i):
    # BG1/2 vibrato source measured unloaded, before the coupling network.
    return path(15,i).replace('R7 reg','''R1 reg c1 5.6k
R2 reg b2 56k
R3 reg b1 56k
R4 reg c2 5.6k
C1 c1 b2 1u
C2 c2 b1 1u
Q1 c1 b1 0 N
Q2 c2 b2 0 N
R7 reg''').replace('.ic ','.ic V(b1)=0.68 ').replace('65m','650m')
def longtest(i):
    s=longdeck(i)
    results=[]
    for engine in ['ngspice','LTspice']:
        deck=s if engine=='ngspice' else dialect(s).replace('.save ','.save V(c1) ')
        out=name(deck)
        if not out.exists():
            if engine=='ngspice':
                x=run(deck,nodes='vcc speaker c1 c4 c6 c8 c10')
            else:
                with tempfile.TemporaryDirectory(prefix='jdq33-') as d:
                    p=Path(d)/'long.cir'
                    p.write_text(deck)
                    hidden([str(lt),'-b',str(p)],p.parent)
                    x=readraw(p.with_suffix('.raw'))
            np.savez(out,**x)
        x=np.load(out)
        assert x['time'][-1]>.64999
        row={}
        for n in ['c1','c4','c6','c8','c10']:
            g=edges(x,n)
            z=g[g>.15]
            assert len(z)>=3
            row[n]=float(1/np.mean(np.diff(z)))
        row['rms']=float(np.std(np.interp(np.arange(.15,.65,1/96000),x['time'],x['speaker'])))
        print(i,engine,row,flush=True)
        results.append(row)
    Path(f'long-{i}.json').write_text(json.dumps(results,indent=2))
    for key in results[0]:
        assert abs(results[1][key]/results[0][key]-1)<dict(c1=.05,rms=.10).get(key,.01)
if __name__=='__main__':
    Path('long.cir').write_text(longdeck(1))
    for i in [1,2]:longtest(i)
