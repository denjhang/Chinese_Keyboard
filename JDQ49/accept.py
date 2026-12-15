from pathlib import Path
import os,sys,subprocess as sp,tempfile,json,csv,base64
import numpy as np
os.chdir(Path(__file__).resolve().parent)
sys.path.insert(0,str(Path('../SDQ-1').resolve()))
from spice import run
from ltcheck import hidden,lt,readraw

def measure(y):
    z=y[4800:]
    a=z-z.mean()
    i=np.where((a[:-1]<0)&(a[1:]>=0))[0]
    e=i-a[i]/(a[i+1]-a[i])
    assert len(e)>4 and np.isfinite(z).all() and z.std()>.01
    return (len(e)-1)*48000/(e[-1]-e[0]),z.std()

def solve(k):
    s=Path(f'traces/{k}.cir').read_text()
    nodes='y0 y1 y2 y3'
    cache=Path('traces')/f'{k}.npz'
    if '--ng' in sys.argv:
        x=run(s,nodes='vcc speaker '+nodes)
        assert x['time'][-1]>.19999 and np.all(np.diff(x['time'])>=0)
        np.savez(cache,**{n:np.interp(np.arange(9600)/48000,x['time'],x[n]) for n in nodes.split()})
        for n in nodes.split():
            bank.append(base64.b64encode(np.round(np.load(cache)[n]*12000).astype('<i2')).decode())
        print(k,flush=True)
        return
    ng=np.load(cache)
    with tempfile.TemporaryDirectory() as d:
        p=Path(d)/'jdq.cir'
        p.write_text(s.replace('.end','.options plotwinsize=0 threads=1\n.save V(y0) V(y1) V(y2) V(y3)\n.end'))
        hidden([str(lt),'-b',str(p)],Path(d))
        if not p.with_suffix('.raw').exists():
            raise RuntimeError(p.with_suffix('.log').read_bytes()[:800])
        l=readraw(p.with_suffix('.raw'))
    for x in [l]:
        assert x['time'][-1]>.19999 and np.all(np.diff(x['time'])>=0)
    for m,n in enumerate(nodes.split()):
        y,z=ng[n],np.interp(np.arange(9600)/48000,l['time'],l[n])
        f,r=measure(y)
        h,b=measure(z)
        w,c=measure(rt[k,m])
        bank.append(base64.b64encode(np.round(y*12000).astype('<i2')).decode())
        rows.append([k+1,m,f,r,h,b,w,c,abs(h/f-1)*100,abs(b/r-1)*100,abs(1200*np.log2(w/f)),abs(c/r-1)*100])
    print(k+1,flush=True)

if __name__=='__main__':
    Path('traces').mkdir(exist_ok=True)
    if '--ng' in sys.argv:sp.run(['node','check.cjs'],check=True)
    rt=np.fromfile('rt.bin','<f4').reshape(49,4,-1)
    bank,rows=[],[]
    for k in range(49):solve(k)
    if '--ng' in sys.argv:
        Path('bank.js').write_text('const samples='+json.dumps(bank))
        sys.exit()
    with open('results.csv','w',newline='') as f:
        t=csv.writer(f)
        t.writerow('key mode ngHz ngRms ltHz ltRms wasmHz wasmRms ltPct ltRmsPct cents wasmRmsPct'.split())
        t.writerows(rows)
    Path('bank.js').write_text('const samples='+json.dumps(bank))
    errors=np.max(np.array(rows)[:,-4:],axis=0)
    print(errors)
    assert np.all(errors<[1,10,10,5])

