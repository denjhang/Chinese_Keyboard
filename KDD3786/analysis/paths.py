"""Factorial interventions at the accompaniment coupling, VIB coupling and supply."""
from held_am import *
meta=load('paths-factorial')
runs={}
for row in meta['rows']:
 tag=row['tag']
 a=np.fromfile(root/('paths-'+tag+'.bin'),'<f4').reshape(meta['frames'],-1)
 assert a.shape[1]==len(meta['nodes']) and row['residual']<=1e-8
 v=dict(zip(meta['nodes'],a.T))
 v['L']=v['V9']-v['LSP']
 v['R']=v['V9']-v['RSP']
 v['Vbe']=v['LIN']-v['LE']
 clocks={n:phase(v[n])[1] for n in ('VIB','CLK3')}
 clocks['both']=np.column_stack(list(clocks.values()))
 run={}
 headroom=np.minimum(v['LOUT'],v['V9']-v['LOUT'])
 run['near_rail_pct']=float(100*np.mean(np.concatenate([headroom[48*a:48*b] for a,b in windows])<.5))
 for n in ('V9','V8'):
  run[n+'_ripple_mV']=float(np.median([np.std(v[n][48*a:48*b])*1000 for a,b in windows]))
 env={n:envelope(v[n],48000) for n in 'MO PRE MIXAC LV MA LINPUT LIN Vbe LOUT L R'.split()}
 env['gain']=env['L']-env['LINPUT']
 for n,x in env.items():
  r=measure(x,clocks)
  r['extra_CLK3_R2']=r['both']['cv_R2']-r['VIB']['cv_R2']
  run[n]=r
 runs[tag]=run
 print(tag,np.round([run['V9_ripple_mV'],run['V8_ripple_mV'],run['L']['level_dB'],*[run[n]['CLK3']['amplitude_dB'] for n in ['MO','LINPUT','gain','L']],run['L']['extra_CLK3_R2']],4))
assert len(runs)==9
for key in ['V8_ripple_mV','V9_ripple_mV']:
 assert runs['stiff'][key]<runs['base'][key]*.5
for before,after in [('base','mixCut'),('stiff','mixCutStiff'),('vibCut','vibCutMixCut'),('vibCutStiff','vibCutMixCutStiff')]:
 assert runs[after]['L']['CLK3']['amplitude_dB']<runs[before]['L']['CLK3']['amplitude_dB']*.15
assert runs['base']['near_rail_pct']>runs['organCut']['near_rail_pct']+10
result=dict(windows_ms=windows,runs=runs)
(root/'paths-report.json').write_text(json.dumps(result,indent=2,allow_nan=False))
(root/'paths-data.js').write_text('const organPathsStudy='+json.dumps(result,allow_nan=False)+';\n')
