"""Load the board-2 decoder directly through K7. Two divider ports use pitch measured at key 15."""
from beatcheck import *
from burst import burst
from pathlib import Path
def joined(m,style):
    s=timing(m,112).split('Rdummy')[0]
    voice=burst(0,390.66)
    a=voice[voice.index('Vy16'):voice.index('Rdummy')]
    links=['heavy','weak','vcc'] if style==0 else ['vcc','heavy','weak']
    for port,target in zip(['j3','j5','j8'],links):
        a+=f'RK7{port} {port} {target} 0.02\n'
    return s+'Vreg reg 0 6\n'+a+"""Rdummy speaker 0 8
.options method=gear reltol=0.0002
.ic V(b1)=0.68 V(b2)=0 V(b3)=0.68 V(b4)=0 V(b5)=0.68 V(b6)=0
.tran 30u 2.82 0 30u
.end
"""
def validate(pair):
    m,style=pair
    result=[]
    s=joined(m,style)
    probes='heavy weak j9 c14 c15 c16'
    for flag in [False,True]:
        p=Path('rhythm')/f'coupled-{m}-{style}-{int(flag)}.cir'
        q=p.with_suffix('.json')
        deck=dialect(s,probes) if flag else s
        if p.exists() and p.read_text()==deck and q.exists():
            data=json.loads(q.read_text())
        else:
            x=simulate(s,probes,flag)
            assert x['time'][-1]>2.819
            hits=series(x)
            data=[]
            for t,gate,width in hits:
                if t+.14>2.82:continue
                times=t+np.arange(6720)/48000
                amps=[float(np.interp(times,x['time'],x[n]).std()) for n in ['c14','c15','c16','j9']]
                data.append([t,gate,width,*amps])
            print(m,style,flag,data,flush=True)
            p.write_text(deck)
            q.write_text(json.dumps(data))
        assert len(data)>=3
        for i,row in enumerate(data):
            assert row[1]==('weak' if i%m else 'heavy')
            assert np.argmax(row[3:6])==style+int(i%m!=0) and row[6]>.001,row
        result.append(data)
    a,b=result
    assert len(a)==len(b)
    errors=[[abs(x[i]/y[i]-1)*100 for i in (0,2,6)] for x,y in zip(a,b)]
    assert all(t<1 and w<10 and r<10 for t,w,r in errors),errors
    return [m,style,len(a),*np.max(errors,axis=0)]
if __name__=='__main__':
    with concurrent.futures.ThreadPoolExecutor(2) as pool:
        rows=list(pool.map(validate,[(m,j) for m in [3,2,4] for j in [0,1]]))
    np.savetxt('coupled.csv',rows,delimiter=',',fmt='%.7g',header='meter,mode,hits,timePct,widthPct,J9rmsPct',comments='')
