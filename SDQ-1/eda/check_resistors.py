"""Re-simulate both pitches of every key against the same unmodified SPICE deck."""
import sys,re,csv,json,math
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
here=Path(__file__).resolve().parent
sys.path.insert(0,str(here.parent))
from render import deck,run,np
from bank import sample
selected=json.loads((here/'resistor-values.json').read_text())
def revise(src):
    return re.sub(r'^(R2_(\d+) tap\d+ tap\d+ )\d+$',lambda m:m[1]+str(selected['2R'+m[2]]),src,flags=re.M)
def measure(d,h):
    s=run(d,'65m','6u','c1 c4 c5 c8 vcc speaker')
    art=sample(s,h)
    t=s['time'];y=s['c5' if h else 'c8']
    i=np.flatnonzero((t[1:]>.017)&(y[1:]>1.6)&(y[:-1]<=1.6))
    edges=t[i]+(1.6-y[i])*(t[i+1]-t[i])/(y[i+1]-y[i])
    edges=edges[np.r_[True,np.diff(edges)>.0001]]
    if len(edges)<4:raise ValueError('Not enough cycles')
    hz=(len(edges)-1)/(edges[-1]-edges[0])
    return hz,art['excluded'],art['rms']
def trial(n):
    i,h=divmod(n,2)
    d=deck(i,h)
    a,skips0,r0=measure(d,h)
    b,skips,r=measure(revise(d),h)
    return dict(key=i+1,tap='a' if h else 'c',original_Hz=round(a,5),standard_Hz=round(b,5),delta_cents=round(1200*math.log2(b/a),4),original_excluded=skips0,standard_excluded=skips,original_RMS=r0,standard_RMS=r)
if __name__=='__main__':
    (here/'SDQ-1-E96.cir').write_text(revise((here.parent/'SDQ-1.cir').read_text()),encoding='ascii')
    with ThreadPoolExecutor(4) as pool:rows=list(pool.map(trial,range(58)))
    with (here/'resistor-sweep.csv').open('w',newline='') as f:
        w=csv.DictWriter(f,fieldnames=rows[0].keys());w.writeheader();w.writerows(rows)
    print('max',max(rows,key=lambda r:abs(r['delta_cents'])))
    print('rms cents',math.sqrt(sum(r['delta_cents']**2 for r in rows)/58))
    print('bad',[(r['key'],r['tap']) for r in rows if r['standard_excluded'] or r['original_excluded']])
