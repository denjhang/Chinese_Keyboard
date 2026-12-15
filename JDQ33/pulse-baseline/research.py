from pathlib import Path
import sys,json,subprocess,time
sys.path.insert(0,str(Path('../../SDQ-1').resolve()))
from spice import run,np,tempfile
from ltcheck import hidden,lt,readraw
params=[[.32,10000,4700],[.5,20000,10000],[.5,4700,1000],[.19,4300,4700],[.26,12000,2200]]
Path('params.js').write_text('const voices='+json.dumps(params)+';if(typeof module!="undefined")module.exports=voices')
def deck(k):
    f=440*2**((k-16)/12)
    s='JDQ33 equivalent key %d\n'%(k+1)
    for i,(d,r,c) in enumerate(params):
        s+=f'V{i} a{i} 0 pulse(-0.6 0.6 0 1u 1u {d/f-1e-6} {1/f})\nR{i} a{i} b{i} {r}\nC{i} b{i} 0 {c}p\nE{i} y{i} 0 b{i} 0 1\nRL{i} y{i} 0 8\n'
    return s+'.options plotwinsize=0\n.tran 4u 65m 0 4u\n.end\n'
def measure(t,y):
    assert t[-1]>=.06499
    z=np.interp(np.arange(.01,.065,1/192000),t,y)
    e=np.where((z[:-1]<0)&(z[1:]>=0))[0]
    return [float(192000*(len(e)-1)/(e[-1]-e[0])),float(z.std())]
rows=[]
if 'lt' in sys.argv:
    s=deck(16)
    for i,(d,r,c) in enumerate(params):
        s=s.replace(f'{d/440-1e-6} {1/440}',f'{{{d}/freq-1u}} {{1/freq}}')
    s=s.replace('.options','.step param idx 0 31 1\n.param freq=440*2**((idx-16)/12)\n.save V(y0) V(y1) V(y2) V(y3) V(y4)\n.options numthreads=1')
    s=s.replace(' numthreads=1',' threads=1')
    p=Path('sweep.cir').resolve()
    p.write_text(s)
    with tempfile.TemporaryDirectory() as folder:
        q=Path(folder)/'sweep.cir'
        q.write_text(s)
        hidden([str(lt),'-b',str(q)],q.parent)
        b=readraw(q.with_suffix('.raw'))
    parts=np.split(np.arange(len(b['time'])),np.where(np.diff(b['time'])<0)[0]+1)
    assert len(parts)==32
    for k,j in enumerate(parts):
        for i in range(5):
            rows.append(measure(b['time'][j],b['y%d'%i][j]))
    Path('lt.json').write_text(json.dumps(rows))
    sys.exit()
for k in range(32):
    s=deck(k)
    Path('key%02d.cir'%(k+1)).write_text(s)
    a=run(s.replace('.options','Vcc vcc 0 9\nRs speaker 0 8\n.options'),nodes='vcc speaker y0 y1 y2 y3 y4')
    for i in range(5):
        n='y%d'%i
        rows.append([k,i,*measure(a['time'],a[n])])
    print(k,flush=True)
Path('reference.json').write_text(json.dumps(rows))
