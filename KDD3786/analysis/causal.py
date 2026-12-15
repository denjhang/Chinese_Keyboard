from held_am import *
meta=load('causal-meta')
runs={}
for row in meta['rows']:
 tag=row['tag']
 a=np.fromfile(root/('causal-'+tag+'.bin'),'<f4').reshape(meta['frames'],-1)
 v=dict(zip(meta['nodes'],a.T))
 v['L']=v['V9']-v['LSP'];v['R']=v['V9']-v['RSP']
 v['mix']=(v['L']+v['R'])/2
 clocks={};rates={}
 for name in ['VIB','CLK3']:
  rates[name],clocks[name]=phase(v[name])
 clocks['both']=np.column_stack(list(clocks.values()))
 run={'rates_Hz':rates,'ME_span_V':float(np.ptp(np.percentile(v['ME'][t*48],[10,90])))}
 for n in ['PLUCK','MO','L','R','mix']:
  run[n]=measure(envelope(v[n],48000),clocks)
 runs[tag]=run
 print(tag,np.round([*rates.values(),run['ME_span_V'],run['MO']['level_dB'],run['MO']['VIB']['cv_R2'],run['L']['VIB']['cv_R2'],run['L']['CLK3']['cv_R2'],run['mix']['depth_dB']],4))
# Independent recorded microphones. Frequencies fixed from earlier phase study.
with wave.open(str(root/'contact-stereo.wav')) as w:
 sr=w.getframerate()
 stereo=np.frombuffer(w.readframes(w.getnframes()),'<i2').reshape(-1,2)/32768
fixed={str(f):basis(2*np.pi*t*f/1000) for f in (4.1,5.64,15.66)}
recording={n:measure(envelope(x,sr),fixed) for n,x in [('micL',stereo[:,0]),('micR',stereo[:,1]),('mix',stereo.mean(1))]}
print('micL',recording['micL'])
assert runs['tempo']['rates_Hz']['CLK3']<.6*runs['base']['rates_Hz']['CLK3']
assert runs['vib']['rates_Hz']['VIB']<.6*runs['base']['rates_Hz']['VIB']
assert runs['isolate']['ME_span_V']<.01*runs['base']['ME_span_V']
assert runs['isolate']['L']['VIB']['cv_R2']<.02 and runs['isolate']['L']['CLK3']['cv_R2']>.15
result=dict(windows_ms=windows,runs=runs,recording=recording)
(root/'causal.json').write_text(json.dumps(result,indent=2,allow_nan=False))
(root/'causal-data.js').write_text('const organCausal='+json.dumps(result,allow_nan=False)+';\n')
