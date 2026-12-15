"""Recover signed device currents from the same decks as the audio bank."""
from render import deck,run,np,root,re,cache,ThreadPoolExecutor
import json,base64,hashlib
def trace(i,custom=None):
    s=custom or deck(i//2,i%2)
    nodes=set()
    for l in s.splitlines()[2:]:
        if l[0] in 'RQCDV':
            nodes.update(l.lower().split()[1:4 if l[0]=='Q' else 3])
    nodes=sorted(n for n in nodes if n!='0' and (not n.startswith('tap') or n=='tap0'))
    vectors=['@c1_%d[i]'%j for j in range(1,14)]+['@qbg%d[%s]'%(j,b) for j in range(1,12) for b in ['ic','ib']]+['@d1_1[id]']
    s=re.sub(r'\.tran .*','.tran 6u 85m 0 6u uic' if custom else '.tran 6u 23m 12m 6u uic',s)
    if custom:return {k.removeprefix('i('):v for k,v in run(s,nodes=' '.join(nodes),vectors=vectors).items()}
    f=cache/('flow-'+hashlib.sha256(s.encode()).hexdigest()[:12]+'.npz')
    if not f.exists():
        x=run(s,nodes=' '.join(nodes),vectors=vectors)
        np.savez(f,**x)
    x={k.removeprefix('i('):v for k,v in np.load(f).items()}
    return x

def pack(i,raw=None):
    x=trace(i) if raw is None else dict(raw)
    t=x.pop('time')
    x.pop('y')
    c=x['c8']
    rises=t[1:][(c[1:]>=1.6)&(c[:-1]<1.6)]
    # One complete slow-divider cycle contains two high-tap cycles.
    a,b=rises[-2:]
    if raw is None:assert .0008<b-a<.0052
    clock=np.linspace(a,b,240,endpoint=False)
    sampled={k:np.interp(clock,t,v) for k,v in x.items()}
    if raw is None:assert max(abs(sampled['@c1_13[i]']))>1e-3
    rows=[]
    for k,y in sampled.items():
        r=np.arcsinh(y*1e6)*2400 if k.startswith('@') else y*3200
        assert np.isfinite(r).all() and max(abs(r))<32767
        rows.append(r)
    data=np.round(rows).astype('<i2').tobytes()
    return list(sampled),[round(a*1e6,3),round((b-a)*1e6,3),base64.b64encode(data).decode()]
if __name__=='__main__':
    frames=[]
    for i in range(58):
        names,row=pack(i)
        if i:assert names==previous
        previous=names
        frames.append(row)
    data=dict(names=names,frames=frames,n=240)
    (root/'flow-bank.js').write_text('const flowBank='+json.dumps(data,separators=(',',':'))+';\n')
    print(len(frames),'transients packed')

