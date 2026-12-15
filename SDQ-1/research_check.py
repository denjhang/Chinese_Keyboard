"""Verify persisted traces against generated decks, then rerun both C taps."""
from render import cache,deck,edges,source,run,root,np
from bank import sample
import csv,json,subprocess,os
def check():
    records=list(csv.DictReader((root/'spice-check.csv').open()))
    assert len(records)==58 and len({(r['key'],r['tap']) for r in records})==58
    bank=json.loads((root/'bank.js').read_text().split(',spiceBank=')[1].split(';')[0])
    assert len(bank)==58
    decks=json.loads(subprocess.check_output(['node','-e',"""
const p=require('./spice-params.json'),net=require('./netlist')
process.stdout.write(JSON.stringify(Array.from({length:58},(_,i)=>net(p,i>>1,!!(i%2),.4)).concat(net(p,5,false,.4,'LTspice'))))
"""],cwd=root,creationflags=getattr(subprocess,'CREATE_NO_WINDOW',0)))
    assert decks[-1]==(root/'SDQ-1-LTspice.cir').read_text()
    stats=[]
    for j,row in enumerate(records):
        key=j//2;high=j%2
        assert decks[j]==deck(key,high)
        assert int(row['key'])==key+1 and row['tap']==('a' if high else 'c')
        with np.load(cache/f'{key}-{high}.npz') as trace:x=dict(trace)
        assert np.all(np.diff(x['time'])>0)
        for v in x.values():assert np.isfinite(v).all()
        assert np.allclose(x['y'],x['vcc']-x['speaker'])
        s=sample(x,high)
        assert s==bank[j] and s['excluded']==0 and s['cycles']>=5
        for k in ('hz','freq','rms','cycles','start'):assert float(row[k])==s[k]
        freq=[]
        for k in ('c4','c5','c8'):
            t=edges(x,k)
            freq.append(1/np.diff(t).mean())
        assert max(abs(freq[0]/freq[1]/2-1),abs(freq[1]/freq[2]/2-1))<.01
        if key==5:
            lfo=1/np.mean(np.diff(edges(x,'c1',.15)))
            assert abs(lfo-5.1)<.15
            stats.append(dict(tap=row['tap'],master=freq[0],first=freq[1],second=freq[2],lfo=lfo,rms=s['rms']))
    for h in range(2):
        fresh=sample(run(deck(5,h),'65m','6u','c4 c5 c8 vcc speaker'),h)
        assert abs(fresh['freq']/bank[10+h]['freq']-1)<.01
        assert abs(fresh['rms']/bank[10+h]['rms']-1)<.05
        stats[h]['freshHz']=fresh['freq']
    print(stats)
    (root/'ng-report.json').write_text(json.dumps(dict(paths=len(records),reference=stats),indent=2))
if __name__=='__main__':check()

