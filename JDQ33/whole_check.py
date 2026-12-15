"""Measure branch currents directly from ngspice transient vectors."""
from whole import build,deck,Path,exe,flags,np,subprocess,tempfile,os,csv,json

def solve(s,parts):
    saves=[]
    for k in parts:
        for v in {'R':['i'],'C':['i'],'D':['id'],'Q':['ic','ib','ie'],'V':[]}[k[0]]:
            saves.append(f'.save @{k.lower()}[{v}]')
    with tempfile.TemporaryDirectory() as d:
        p=Path(d)
        (p/'board.cir').write_text(s.replace('.end','.save all\n'+'\n'.join(saves)+'\n.control\nset filetype=binary\nrun\nwrite out.raw all\nquit\n.endc\n.end'))
        env=dict(os.environ,SPICE_SCRIPTS=str(exe.parent.parent/'share/ngspice/scripts'))
        r=subprocess.run([str(exe),'-n','-b','-o','log.txt','board.cir'],cwd=d,env=env,creationflags=flags,timeout=360,capture_output=True)
        log=(p/'log.txt').read_text(errors='replace')
        if r.returncode or 'aborted' in log.lower() or 'Error:' in log:raise RuntimeError(log[-1200:])
        head,b=(p/'out.raw').read_bytes().split(b'Binary:',1)
        names=[l.split()[1].lower() for l in head.decode().split('Variables:')[-1].splitlines() if l.strip()]
        a=np.frombuffer(b,'<f8',offset=2 if b.startswith(b'\r\n') else 1).reshape(-1,len(names))
        assert np.isfinite(a).all()
        return dict(zip(names,a.T))

def labels():
    for board,limits in enumerate([[55,33,16,2],[46,18,16,10],[32]],1):
        for kind,n in zip('RCQD',limits):
            for i in range(1,n+1):
                yield kind+('' if board==1 else str(board)+'_')+str(i),str(board)+('BG' if kind=='Q' else kind)+str(i)

def measure():
    models,parts=build()
    s=deck(models,parts)
    x=solve(s,parts)
    t=x['time']
    assert t[-1]>=.064999
    tt=np.linspace(.015,.065,25001)
    def sample(name):return np.interp(tt,t,x[name])
    def voltage(n):return sample('v('+n.lower()+')') if n!='0' else 0
    def stats(a):return [float(a.min()),float(a.max()),float(np.sqrt(np.mean(a*a)))]
    rows=[]
    ids=dict(labels())
    assert len(ids)==228 and ids.keys()<=parts.keys()
    residual={}
    for k,f in parts.items():
        q=k.startswith('Q')
        pins=f[:3 if q else 2]
        def current(v):
            name='@'+k.lower()+'['+v+']'
            return sample(name if name in x else 'i('+name+')')
        i=sample('i(vbat)') if k=='Vbat' else current({'Q':'ic','D':'id'}.get(k[0],'i'))
        currents=[i,current('ib'),current('ie')] if q else [i,-i]
        for n,a in zip(pins,currents):residual[n]=residual.get(n,0)+a
        rows.append([ids.get(k,''),k,*pins,*([] if q else ['']),' '.join(f[len(pins):]),*stats(voltage(pins[0])-voltage(pins[-1])),*stats(i),*([*stats(voltage(pins[1])-voltage(pins[2])),*stats(currents[1]),*stats(currents[2])] if q else ['']*9)])
    peaks={n:float(abs(a).max()) for n,a in residual.items()}
    report=dict(numbered=len(ids),total=len(rows),steps=len(t),window_s=[.015,.065],max_kcl_A=max(peaks.values()),worst_node=max(peaks,key=peaks.get),nodes={})
    for n in ['reg','r_reg','c4','c6','c8','c10','c11','speaker']:
        y=voltage(n)
        edges=tt[1:][(y[:-1]<2)&(y[1:]>=2)]
        report['nodes'][n]=dict(pp_V=float(np.ptp(y)),rising_2V_Hz=float(1/np.mean(np.diff(edges))) if len(edges)>2 else None)
    Path('whole.cir').write_text(s)
    with open('whole-parts.csv','w',newline='',encoding='utf-8-sig') as h:
        w=csv.writer(h)
        w.writerow(['label','ref','pin1_C','pin2_B','pin3_E','value']+[v+'_'+m for v in ['V12_or_VCE_V','I_or_IC_A','VBE_V','IB_A','IE_A'] for m in ['min','max','rms']])
        w.writerows(rows)
    Path('whole-report.json').write_text(json.dumps(report,indent=2))
    print(report)
if __name__=='__main__':measure()
