"""Measure the same 100..400 ms window at both sample rates. No phase locking."""
from pathlib import Path
import json,numpy as np
root=Path(__file__).resolve().parent
spec=json.loads((root/'gate-sweep.json').read_text())
names=spec['nodes']
def stats(rows,fs,names=names):
    n=dict(zip(names,rows.T))
    n['left']=n['V9']-n['LSP']
    n['right']=n['V9']-n['RSP']
    n['mix']=(n['right']+n['left'])/2
    clip=slice(fs//10,fs*4//10)
    result={}
    size=fs*16//1000
    h=np.hanning(size)
    phase=h*np.exp(-2j*np.pi*645*np.arange(size)/fs)
    for key in ('PLUCK','MG','MO','LINPUT','left','right','mix'):
        x=n[key]
        windows=np.lib.stride_tricks.sliding_window_view(x,size)[fs*92//1000:fs*392//1000:fs//500]
        env=2*abs((windows-windows.mean(axis=1,keepdims=True))@phase)/h.sum()
        lo,hi=np.percentile(env,[10,90])
        result[key]=dict(depth_dB=float(20*np.log10(hi/lo)),median_V=float(np.median(env)),
                         rms_V=float(np.sqrt(np.mean(x[clip]**2))))
    result['ME_V']=np.percentile(n['ME'][clip],[10,90]).tolist()
    result['Q92_BC_forward_fraction']=float(np.mean(n['MG'][clip]>n['MO'][clip]))
    result['Q92_low_collector_fraction']=float(np.mean(n['MO'][clip]<.2))
    if 'LOUT' in n:
        # For NPN QL1 and QL3, Vb>Vc indicates a forward-biased B-C junction.
        # For PNP QL4 the sign is reversed.
        for id,b,c,sign in [('QL1','LIN','LLO',1),('QL3','LHI','V9',1),('QL4','LLO','G',-1)]:
            v=sign*(n[b]-(n[c] if c!='G' else 0))
            result[id+'_BC_forward_fraction']=float(np.mean(v[clip]>0))
        result['LOUT_V']=np.percentile(n['LOUT'][clip],[1,99]).tolist()
        result['SP2_W']=result['left']['rms_V']**2/8
    return result
wasm={}
for case in spec['results']:
    key=case['tag']
    rows=np.fromfile(root/('sweep-'+key+'.bin'),'<f4').astype(float).reshape(spec['frames'],-1)
    assert rows.shape[1]==len(names)
    d=wasm[key]=stats(rows,spec['opt']['rate'])
    print(key,*[round(d[k]['depth_dB'],3) for k in ['MO','left','mix']],round(d['Q92_BC_forward_fraction'],3))
ng={}
for path in sorted((root.parent/'spice').glob('gate-*.dat')):
    tag=path.stem[5:]
    if tag not in wasm:continue
    with path.open() as f:assert f.readline().upper().split()[1:]==['V('+k+')' for k in names]
    table=np.loadtxt(path,skiprows=1)
    assert table.shape==(50001,len(names)+1) and np.allclose(table[:,0],np.arange(50001)/100000)
    d=ng[tag]=stats(table[:-1,1:],100000)
    d['wasm_error']={k:dict(depth_dB=wasm[tag][k]['depth_dB']-d[k]['depth_dB'],
                            rms_dB=float(20*np.log10(wasm[tag][k]['rms_V']/d[k]['rms_V']))) for k in ['MO','left','right','mix']}
    print('ng',tag,d['MO']['depth_dB'],d['mix']['depth_dB'],d['wasm_error'])
drive={}
if (root/'gate-drive.json').exists():
    trial=json.loads((root/'gate-drive.json').read_text())
    for case in trial['results']:
        key=case['tag']
        rows=np.fromfile(root/('sweep-'+key+'.bin'),'<f4').astype(float).reshape(trial['frames'],-1)
        d=drive[key]=stats(rows,trial['opt']['rate'],trial['nodes'])
        print(key,*[round(d[k]['depth_dB'],2) for k in ('LINPUT','left','mix')],round(d['SP2_W'],3),round(d['QL1_BC_forward_fraction'],3))
        if case['W4']==100:
            ref=wasm['reference' if case['value']==90 else 'Q92-BF-55']
            assert d['left']==ref['left']
    table=[[c['value'],c['W4'],*[drive[c['tag']][k]['depth_dB'] for k in ('MO','LINPUT','left','mix')],drive[c['tag']]['SP2_W']] for c in trial['results']]
    (root/'drive-data.js').write_text('const driveData='+json.dumps(table,allow_nan=False)+';',encoding='utf8')
(root/'gate-results.json').write_text(json.dumps(dict(window_ms=[100,400],wasm=wasm,ng=ng,drive=drive),indent=2,allow_nan=False))
