"""Cross-check all 29 keys at both K1 taps in a single LTspice batch."""
from ltcheck import *
import csv
from bank import sample
def sweep():
    s=(root/'SDQ-1-LTspice.cir').read_text()
    s=re.sub(r'Rkey(\d+) keys (tap\d+) .*',lambda m:f'Rkey{m[1]} keys {m[2]} {{if(abs(floor(sel/2)-{int(m[1])-1})<0.1,0.01,1e12)}}',s)
    s=s.replace('RK1a c5 k1 1000000000000','RK1a c5 k1 {if(sel-2*floor(sel/2)>0.5,0.02,1e12)}')
    s=s.replace('RK1c c8 k1 0.02','RK1c c8 k1 {if(sel-2*floor(sel/2)>0.5,1e12,0.02)}')
    s=s.replace('.tran 6u 650m','.step param sel 0 57 1\n.tran 6u 49m')
    (root/'SDQ-1-sweep.cir').write_text(s,encoding='ascii')
    with tempfile.TemporaryDirectory(prefix='sdqlt') as folder:
        d=Path(folder)
        board=d/'sweep.cir'
        board.write_text(s,encoding='ascii')
        proc=hidden([str(lt),'-b',str(board)],d)
        if proc.returncode or not (d/'sweep.raw').exists():
            raise RuntimeError((d/'sweep.log').read_text(errors='replace')[-800:])
        x=readraw(d/'sweep.raw')
    starts=np.r_[0,np.flatnonzero(np.diff(x['time'])<0)+1]
    assert len(starts)==58,len(starts)
    refs=list(csv.DictReader((root/'spice-check.csv').open()))
    result=[]
    for i,(start,end) in enumerate(zip(starts,np.r_[starts[1:],len(x['time'])])):
        z={k:v[start:end] for k,v in x.items()}
        z['y']=z['vcc']-z['speaker']
        assert z['time'][-1]>.04899
        item=sample(z,i%2)
        r=refs[i]
        err=abs(item['freq']/float(r['freq'])-1)
        rms=abs(item['rms']/float(r['rms'])-1)
        result.append(dict(key=i//2+1,tap=r['tap'],ltHz=item['freq'],ngHz=r['freq'],ltRMS=item['rms'],ngRMS=r['rms'],deltaHzPct=round(100*err,4),deltaRMSPct=round(100*rms,4),excluded=item['excluded']))
    with (root/'lt-sweep.csv').open('w',newline='') as f:
        w=csv.DictWriter(f,fieldnames=result[0].keys())
        w.writeheader()
        w.writerows(result)
    print('LTspice paths',len(result),'max deviation %',max(x['deltaHzPct'] for x in result),max(x['deltaRMSPct'] for x in result))
    assert all(x['deltaHzPct']<=1 and x['deltaRMSPct']<=10 and x['excluded']==0 for x in result)
if __name__=='__main__':sweep()

