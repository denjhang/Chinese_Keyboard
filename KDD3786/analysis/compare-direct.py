import wave,json
from pathlib import Path
import numpy as np
path=Path('analysis')
report=json.loads((path/'organ-circuit.json').read_text())
rate=report['options']['rate']
traces=np.fromfile(path/'organ-circuit.bin','<f4').reshape(-1,len(report['nodes']))
def node(s):return traces[:,report['nodes'].index(s)]
def audio(name):
 with wave.open(str(name)) as w:
  return np.frombuffer(w.readframes(w.getnframes()),'<i2').reshape(-1,w.getnchannels())/32768,w.getframerate()
def spectrum(x,fs):
 x=x-x.mean()
 a=abs(np.fft.rfft(x*np.hanning(len(x)),fs*4))
 peaks=[int(k) for k in np.flatnonzero((a[1:-1]>a[:-2])&(a[1:-1]>a[2:]))+1 if 60<k/4<2600]
 top=sorted(peaks,key=lambda k:-a[k])[:8]
 f=(np.argmax(a[560:720])+560)/4
 harm=np.array([a[int((f*i-10)*4):int((f*i+10)*4)].max() for i in range(1,7)])
 env=np.std(x[:len(x)//(fs//100)*(fs//100)].reshape(-1,fs//100),axis=1)
 return dict(peaks_Hz=[k/4 for k in top],f1_band_Hz=f,harmonic_dB=np.round(20*np.log10(harm/harm.max()),2).tolist(),envelope_10ms_p90_p10_dB=round(float(20*np.log10(np.percentile(env,90)/np.percentile(env,10))),2))
ref,sr=audio('Organ-ABC.wav')
with wave.open(str(path/'organ-reference.wav'),'wb') as w:
 w.setparams((1,2,sr,0,'NONE','NONE'))
 w.writeframes(np.rint(ref[:int(sr*1.2),0]*32768).astype('<i2').tobytes())
sim,fs=audio(path/'organ-circuit.wav')
metrics={'recording_250.62_to_251.37':spectrum(ref[sr//4:sr,0],sr)}
for j,s in enumerate(['LSP','RSP']):
 err=abs(sim[:,j]*report['scale']*32768/32767-(node('V9')-node(s))).max()
 # Half a PCM16 least significant bit plus roundoff of two float32 traces.
 assert err<=report['scale']/65534+2e-6,err
 metrics[s]=spectrum(sim[fs//4:fs,j],fs)
metrics['mix']=spectrum(sim[fs//4:fs].mean(axis=1),fs)
for n in ['TEMPO','VIB','BEATP','TRIG','CG2','CG','CE','HC','CHBUS','DIV','F1']:
 x=node(n)
 metrics[n]=[round(float(x.min()),4),round(float(x.max()),4)]
 if n in ['TEMPO','BEATP','TRIG']:
  metrics[n+'_events_ms']=(np.flatnonzero((x[1:]>3)&(x[:-1]<=3))*1000/fs).round(2).tolist()
print(metrics)
(path/'organ-metrics.json').write_text(json.dumps(metrics,indent=1))
spice,sprate=audio('spice/speakers.wav')
comparison={}
for title,track,sample_rate in [('实机',ref,sr),('ngspice',spice,sprate),('JS',sim,fs)]:
 segment=track[int(.05*sample_rate):int(.8*sample_rate)].mean(axis=1)
 comparison[title]=spectrum(segment,sample_rate)
Path('spice/compare.json').write_text(json.dumps(comparison,indent=1,ensure_ascii=False),encoding='utf8')
html=Path('index.html')
text=html.read_text(encoding='utf8')
start=text.index('<tr><td>实机</td>')
stop=text.index('</table>',start)
rows=[]
for label,m in comparison.items():
 cells=[label,str(m['f1_band_Hz'])+' Hz',*map(str,m['harmonic_dB']),str(m['envelope_10ms_p90_p10_dB'])+' dB']
 rows.append('<tr>'+''.join('<td>'+s+'</td>' for s in cells)+'</tr>')
html.write_text(text[:start]+'\n'.join(rows)+'\n'+text[stop:],encoding='utf8')
