from held_am import root,load,windows
import numpy as np,json,runpy
analyse=runpy.run_path(str(root/'rail-harmonics.py'))['analyse']
meta=load('t6-meta')
rows={}
parts=json.loads((root.parent/'KDD3786.json').read_text(encoding='utf8'))['parts']
assert meta['options']['tone']==0 and parts['K4']['nets'][8:]==['T6','T3','PLUCK']
assert parts['R28']['nets']==['F4','T6'] and parts['R30']['nets']==['F8','T6']
assert len(meta['nodes'])==16 and len(meta['rows'])==5
for r in meta['rows']:
    tag=r['tag']
    v=dict(zip(meta['nodes'],np.fromfile(root/f't6-{tag}.bin','<f4').reshape(216000,-1).T.astype(float)))
    pa=np.fromfile(root/f't6-{tag}.pa','<f8').reshape(-1,2)
    if tag=='base':
        assert np.array_equal(pa,np.fromfile(root/'pressure-air100.bin','<f8').reshape(-1,2))
    v['L']=v['V9']-v['LSP']
    v['PaL']=pa[:,0];v['PaMix']=pa.mean(1)
    v['I28']=(v['F4']-v['T6'])/r['R28']
    v['I30']=(v['F8']-v['T6'])/r['R30']
    v['I94']=(v['PLUCK']-v['MP'])/parts['R94']['params']['ohm']
    # Sum T6 and PLUCK KCL to eliminate the internal closed switch current.
    off=(2*v['T6']-v['PICK']-v['BRIGHT']+v['PLUCK']-v['T3'])/parts['K4']['params']['Roff']
    shunt=(v['T6']+v['PLUCK'])*1e-9
    err=v['I28']+v['I30']-v['I94']-off-shunt
    row={'kcl_peak_A':float(np.max(abs(err)))}
    assert row['kcl_peak_A']<1e-8
    for n in ['F4','F8','T6','PLUCK','MP','MG','MO','LINPUT','L','PaL','PaMix','I28','I30','I94']:
        row[n]=analyse(v[n],48000,645.5)
    print(tag,row['kcl_peak_A'])
    for n in ['PLUCK','MG','MO','L','PaL','PaMix']:
        print(n,np.round([row[n][f] for f in ('H4_dB','H8_H4_dB','H12_H4_dB','depth_dB')],2))
    rows[tag]=row
assert rows['noF8']['PLUCK']['H8_H4_dB']<rows['base']['PLUCK']['H8_H4_dB']-20
assert rows['noF4']['PLUCK']['H4_dB']<rows['base']['PLUCK']['H4_dB']-30
assert rows['noAC']['MG']['H4_dB']<rows['base']['MG']['H4_dB']-50
assert rows['base']['MO']['H8_H4_dB']>rows['base']['MG']['H8_H4_dB']+3
report=dict(rows=rows,windows=windows,reference=load('rail-harmonics')['mic'])
(root/'t6.json').write_text(json.dumps(report,indent=2,allow_nan=False))
(root/'t6-data.js').write_text('const t6Report='+json.dumps(report,allow_nan=False)+';\n')
