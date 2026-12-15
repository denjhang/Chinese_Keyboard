"""Dynamic contact at held key 15. Compare identical time windows in both solvers."""
from bass import *
from rhythm import simulate
def sequence():
    return make(71).replace('Rcontact D3 top 0.02','''Vcontrol control 0 pulse(0 1 160m 2u 2u 180m 1)
Scontact D3 top control 0 KS
.model KS SW(Ron=0.02 Roff=1e12 Vt=0.5 Vh=0.1)''').replace('65m','520m')
def measure_contact():
    s=sequence()
    probes='c4 c6 c10 control Y7 vol'
    reports=[]
    for second in (False,True):
        deck=s if not second else dialect(s).replace('.save v(c4) v(c6) v(c8) v(c10) v(speaker)','.save V(c4) V(c6) V(c10) V(control) V(Y7) V(vol) V(speaker)')
        p=name(deck)
        if not p.exists():
            if not second:x=run(s,nodes='vcc speaker '+probes)
            else:
                with tempfile.TemporaryDirectory(prefix='jdq33-') as d:
                    q=Path(d)/'bass.cir'
                    q.write_text(deck)
                    hidden([str(lt),'-b',str(q)],q.parent)
                    x=readraw(q.with_suffix('.raw'))
            np.savez(p,**x)
        x=np.load(p)
        assert x['time'][-1]>.51999
        tone=1/np.mean(np.diff(edges(x,'c10')))
        rows=[]
        for t in [.075,.255,.435]:
            grid=t+np.arange(3072)/(256*tone)
            z=np.interp(grid,x['time'],x['speaker'])
            a=abs(np.fft.rfft(z))/1536
            rows.append([float(tone),float(z.std()),float(a[12]),float(a[48])])
        print(second,rows,flush=True)
        reports.append(rows)
    Path('contact.cir').write_text(s)
    Path('contact.json').write_text(json.dumps(reports,indent=2))
    for r in reports:
        assert r[1][2]>max(r[0][2],r[2][2])*3
        assert r[0][3]>r[0][2] and r[2][3]>r[2][2]
    assert max(abs(np.array(reports[0])[:,1]/np.array(reports[1])[:,1]-1))<.10
if __name__=='__main__':measure_contact()
