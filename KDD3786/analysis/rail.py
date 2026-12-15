"""Compare only matched full-length runs. No rescaling of clock or level."""
from held_am import *
from hashlib import sha256
import argparse,runpy
analyse=runpy.run_path(str(root/'rail-harmonics.py'))['analyse']
meta=load('paths-factorial')
nodes='VIB CLK3 V9 V8 LSP RSP LOUT LINPUT MO LHI LLO LIN LE'.split()
steady=np.concatenate([np.arange(a*48,b*48) for a,b in windows])
def stats(v):
    lo=v['LOUT'];hi=v['V9']-lo
    upper=hi<.5
    lower=lo<.5
    # QL3 NPN, QL4 PNP. Both junctions forward biased at the same time.
    q3=(v['LHI']-lo>.5)&(v['LHI']-v['V9']>.1)
    q4=(lo-v['LLO']>.5)&(-v['LLO']>.1)
    q1=(v['LIN']-v['LE']>.5)&(v['LIN']-v['LLO']>.1)
    def pct(x):return float(np.mean(x[steady])*100)
    result=dict(upper_pct=pct(upper),lower_pct=pct(lower),QL3_pct=pct(q3),QL4_pct=pct(q4),QL1_pct=pct(q1))
    result['QL3_upper_overlap_pct']=pct(q3&upper)
    result['QL4_lower_overlap_pct']=pct(q4&lower)
    result['trace_mV']={k:np.rint(1000*x[4800:5376]).astype(int).tolist()
       for k,x in {'out':lo,'rail':v['V9'],'bc3':v['LHI']-v['V9'],'cb4':-v['LLO']}.items()}
    for flag,key in [(upper,'upper'),(lower,'lower')]:
        if 'IC3L' in v:
            i=v['IC3L' if key=='upper' else 'IC4L']
            ix=steady[flag[steady]]
            result[key+'_median_Ic_mA']=float(np.median(i[ix])*1000) if len(ix) else None
    clocks={}
    for name in ('VIB','CLK3'):
        result[name+'_Hz'],clocks[name]=phase(v[name])
    clocks['both']=np.column_stack(list(clocks.values()))
    result['spectra']={}
    for name in ['MO','LINPUT','LOUT']:
        result['spectra'][name]=analyse(v[name],48000,645.5)
    for side in ['L','R']:
        x=v['V9']-v[side+'SP']
        result['spectra'][side]=analyse(x,48000,645.5)
        result[side+'_rms_V']=float(np.sqrt(np.mean(x[steady]**2)))
        result[side+'_held_V']=[float(np.sqrt(np.mean(x[a*48:b*48]**2))) for a,b in windows]
        result[side]=measure(envelope(x,48000),clocks)
    return result
def reference(tag):
    f=root.parent/'spice'/('paths-'+tag+'.dat')
    ok=f.with_suffix('.ok')
    if not ok.exists():return None
    assert ok.read_text().split()==[sha256(p.read_bytes()).hexdigest() for p in [f.with_suffix('.cir'),f]]
    names=[c[2:-1].upper() for c in f.open().readline().split()[1:]]
    assert names==nodes+['CLK1']
    x=np.loadtxt(f,skiprows=1)
    assert np.max(abs(x[:,0]*48000-np.arange(len(x))))<.001
    # WASM stores the end of each frame. Never compare its first frame with DC.
    assert len(x)>=meta['frames']
    if len(x)==meta['frames']:
        # All six analysis windows end at least 100 ms before this missing point.
        assert steady[-1]+1<len(x)
    return stats(dict(zip(names,x[1:,1:].T)))
def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('--partial',action='store_true')
    args=parser.parse_args()
    rows={}
    for row in meta['rows']:
        tag=row['tag']
        f=root/('rail-'+tag+'.bin')
        if not f.exists() and args.partial:continue
        a=np.fromfile(f,'<f4').reshape(meta['frames'],len(nodes)+2).astype(float)
        wasm=stats(dict(zip(nodes+['IC3L','IC4L'],a.T)))
        prior=load('paths-report')['runs'][tag]
        assert abs(wasm['lower_pct']+wasm['upper_pct']-prior['near_rail_pct'])<.002
        assert abs(wasm['L']['CLK3']['amplitude_dB']-prior['L']['CLK3']['amplitude_dB'])<.001
        spice=reference(tag)
        if not args.partial:assert spice,tag
        out=rows[tag]=dict(wasm=wasm,ngspice=spice)
        if spice:
            out['error']={'H8_H4_delta_dB':{name:wasm['spectra'][name]['H8_H4_dB']-spice['spectra'][name]['H8_H4_dB'] for name in wasm['spectra']}}
            for s in ('L','R'):
                out['error'][s+'_rms_pct']=100*(wasm[s+'_rms_V']/spice[s+'_rms_V']-1)
                out['error'][s+'_held_pct']=(100*(np.array(wasm[s+'_held_V'])/spice[s+'_held_V']-1)).tolist()
                out['error'][s+'_CLK3_dB']=wasm[s]['CLK3']['amplitude_dB']-spice[s]['CLK3']['amplitude_dB']
        for source in ('wasm','ngspice'):
            r=out[source]
            if r:print(tag,source,np.round([r[k] for k in ['upper_pct','lower_pct','QL3_pct','QL4_pct','QL1_pct','L_rms_V','R_rms_V']]+[r['L']['CLK3']['amplitude_dB']],4))
    name='rail-partial' if args.partial else 'rail-reference'
    (root/(name+'.json')).write_text(json.dumps(rows,indent=2,allow_nan=False))
    if len(rows)==len(meta['rows']):
        (root/'rail-data.js').write_text('const railStudy='+json.dumps(rows,allow_nan=False)+';\n')
if __name__=='__main__':main()
