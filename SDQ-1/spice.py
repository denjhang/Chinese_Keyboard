"""Headless ngspice transient runner. No GUI executables."""
from pathlib import Path
import numpy as np, subprocess as sp, os, tempfile, re, shutil
root=Path(__file__).resolve().parent
exe=Path(os.getenv('LOCALAPPDATA',''))/'ngspice-41/Library/bin/ngspice_con.exe'
if not exe.exists():
    exe=Path(shutil.which('ngspice_con' if os.name=='nt' else 'ngspice') or 'missing')
flags=getattr(sp,'CREATE_NO_WINDOW',0)
source=(root/'SDQ-1.cir').read_text()
def run(deck,stop=None,step='2u',nodes='reg c1 c4 c5 c6 c8 k1 vcc speaker',vectors=()):
    if stop: deck=re.sub(r'\.tran .*',f'.tran {step} {stop} 0 {step} uic',deck)
    deck=deck.replace('.end\n','.save '+' '.join('v('+x+')' for x in nodes.split())+' '+' '.join(vectors)+'\n.end\n')
    with tempfile.TemporaryDirectory(prefix='sdq') as folder:
        d=Path(folder)
        (d/'board.cir').write_text(deck,encoding='ascii')
        env=os.environ.copy()
        env['SPICE_SCRIPTS']=str(exe.parent.parent/'share/ngspice/scripts')
        result=sp.run([str(exe),'-n','-b','-o','log.txt','-r','out.raw','board.cir'],cwd=d,env=env,stdin=sp.DEVNULL,stdout=sp.PIPE,stderr=sp.STDOUT,creationflags=flags,timeout=360)
        log=(d/'log.txt').read_text(errors='replace') if (d/'log.txt').exists() else ''
        if result.returncode or 'aborted' in log.lower() or not (d/'out.raw').exists():
            raise RuntimeError(str(result.stdout[-500:])+log[-1000:])
        raw=(d/'out.raw').read_bytes()
    binary=b'Binary:' in raw
    header,body=raw.split(b'Binary:' if binary else b'Values:',1)
    columns=[s.split()[1].replace('v(','').rstrip(')') for s in header.decode().split('Variables:')[-1].splitlines() if s.strip()]
    if binary:data=np.frombuffer(body[2 if body.startswith(b'\r\n') else 1:],'<f8').reshape(-1,len(columns))
    else:data=np.fromstring(body,sep=' ').reshape(-1,len(columns)+1)[:,1:]
    x=dict(zip(columns,data.T))
    x['y']=x['vcc']-x['speaker']
    return x
def describe(x,start=.02):
    t=x['time']
    print(len(t),t[-1])
    for name,y in x.items():
        if name=='time':continue
        z=y[t>start];lo,hi=np.percentile(z,[3,97]);mid=(lo+hi)/2
        edges=t[t>start][1:][(z[1:]>mid)&(z[:-1]<=mid)]
        hz=(len(edges)-1)/(edges[-1]-edges[0]) if len(edges)>1 else 0
        print(name,round(lo,4),round(hi,4),round(hz,3))
if __name__=='__main__':describe(run(source))



