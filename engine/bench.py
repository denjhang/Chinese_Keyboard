from pathlib import Path
import sys,json,re,base64,hashlib,subprocess,math
from concurrent.futures import ThreadPoolExecutor
root=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(root/'SDQ-1'))
from spice import run,np
models=['JDQ49','JDQ49A']
def decks(m):
    d=root/m
    s=subprocess.check_output(['node','-e',"console.log(JSON.stringify(Function(require('fs').readFileSync('active-bank.js','utf8')+';return activeData.keys.map(x=>x.deck)')()))"],cwd=d)
    return json.loads(s)+[(d/(x+'.cir')).read_text() for x in ['lfo']+(['K6-0','K6-1','K6-2','K6-3','drum'] if m.endswith('A') else [])]
def parts(s):
    return [l.split() for l in s.splitlines()[1:] if l and l[0] in 'RQCDVE']
def solve(s,k):
    ps=parts(s)
    nodes=sorted({n for p in ps for n in p[1:4 if p[0][0]=='Q' else 3]}-{'0'})
    extra=[]
    for p in ps:
        a=p[0].lower()
        if a[0] in 've':extra.append('i('+a+')')
        for b in {'c':['i'],'d':['id'],'q':['ic','ib']}.get(a[0],[]):extra.append('@'+a+'['+b+']')
    if k<49:
        span=2/(440*2**((k-33)/12))
        s=re.sub(r'\.tran .*',f'.tran 4u {span+.008} .008 4u',s)
    elif k==54:s=s.replace('350m','100m')
    elif k>49:s=s.replace('200u 6','200u 1.5')
    raw=run(s,nodes=' '.join(nodes),vectors=extra)
    x={n.removeprefix('i('):a for n,a in raw.items() if n!='y'}
    t=x.pop('time')
    grid=np.linspace(t[0],t[-1],256 if k<49 else 768)
    signals={n:np.interp(grid,t,a) for n,a in x.items()}
    for p in ps:
        a=p[0].lower()
        if a[0] in 've':signals['@'+a]=signals.pop(a)
        if a[0]=='r':
            v=p[3].lower()
            for suffix,f in [('meg',1e6),('k',1000)]:
                if v.endswith(suffix):v=float(v[:-len(suffix)])*f;break
            signals['@'+a]=(signals.get(p[1],0)-signals.get(p[2],0))/float(v)
        if a[0] in 'cdq':
            signals['@'+a]=signals.pop('@'+a+{'c':'[i]','d':'[id]','q':'[ic]'}[a[0]])
    assert all(np.isfinite(v).all() for v in signals.values())
    return dict(start=t[0],stop=t[-1],n=len(grid),names=list(signals),data=base64.b64encode(np.array(list(signals.values()),dtype='<f4').tobytes()).decode())
def build(m):
    src=decks(m)
    def job(k):
        s=src[k]
        path=root/m/'active'/f'flow{k}.json'
        if path.exists() and json.loads(path.read_text())['s']==s:return json.loads(path.read_text())
        a=dict(s=s,**solve(s,k))
        path.write_text(json.dumps(a))
        print(m,k,flush=True)
        return a
    with ThreadPoolExecutor(3) as pool:frames=list(pool.map(job,range(len(src))))
    (root/m/'flow.js').write_text('const frames='+json.dumps(frames,separators=(',',':')))
if __name__=='__main__':
    for m in models:build(m)
