"""Validate a completed XSPICE run, export stereo speaker voltage and report."""
from pathlib import Path
import numpy as np,json,re,wave,hashlib
root=Path(__file__).resolve().parent
def analyze():
 cir=(root/'full.cir').read_text()
 log=(root/'full.log').read_text(errors='replace')
 if 'ngspice-' not in log or 'aborted' in log.lower() or 'error:' in log.lower():raise RuntimeError('Check full.log')
 seconds=float(re.search(r'tran 2u (\d+)m',cir)[1])*.001
 f=root/'full.dat'
 if f.stat().st_mtime < (root/'full.cir').stat().st_mtime:raise RuntimeError('Stale waveform')
 a=np.loadtxt(f,skiprows=1)
 t=a[:,0]
 if not (np.isfinite(a).all() and abs(t[-1]-seconds)<3e-6 and np.max(abs(np.diff(t)-2e-6))<1e-9):
  raise RuntimeError('Need full linearized 500 kHz record')
 def edges(j,level=4.5):
  x=a[:,j]-level
  return t[1:][(x[1:]>0)&(x[:-1]<=0)]
 clk=edges(1,a[:,13]/2);f1=edges(2)
 if len(clk)<16 or len(f1)<2:raise RuntimeError('Oscillator or divider inactive')
 periods=np.diff(np.searchsorted(clk,f1))
 if np.any(abs(periods-16)>1):raise RuntimeError('Unexpected divider ratio '+str(periods))
 # Symmetric lowpass prior to fractional resampling. No gain shaping or oscillator.
 k=np.arange(-256,257);fc=21000/500000
 h=2*fc*np.sinc(2*fc*k)*np.kaiser(len(k),9);h/=h.sum()
 grid=np.arange(round(seconds*48000))/48000
 pcm=np.stack([np.interp(grid,t,np.convolve(a[:,j],h,'same')) for j in [11,12]],axis=1)
 scale=max(2.,float(abs(pcm).max()))
 with wave.open(str(root/'speakers.wav'),'wb') as w:
  w.setparams((2,2,48000,0,'NONE','NONE'))
  w.writeframes(np.rint(pcm*32767/scale).astype('<i2').tobytes())
 def rms(v):return np.sqrt(np.mean(v**2,axis=0))
 def stats(x):
  spectrum=abs(np.fft.rfft(np.hanning(len(x))*x,n=96000))
  peaks=np.flatnonzero((spectrum[1:-1]>spectrum[2:])&(spectrum[1:-1]>spectrum[:-2]))+1
  peaks=peaks[(peaks>120)&(peaks<6000)]
  env=rms(x[:len(x)//480*480].reshape(-1,480).T)
  return dict(peaks_Hz=(peaks[np.argsort(-spectrum[peaks])[:8]]/2).tolist(),envelope_dB=float(20*np.log10(np.percentile(env,90)/np.percentile(env,10))))
 result=dict(netlist_sha256=hashlib.sha256(cir.encode()).hexdigest(),seconds=seconds,
  dc_V=dict((n,float(v)) for n,v in re.findall(r'^v\((\w+)\) = (\S+)',log,re.M)),
  clock_edges=len(clk),F1_edges=len(f1),F1_Hz=(len(f1)-1)/(f1[-1]-f1[0]),
  tempo_ms=(1000*edges(3)).tolist(),vibrato_ms=(1000*edges(4)).tolist(),
  reset_ms=(1000*edges(5)).tolist(),beat_ms=(1000*edges(6,2)).tolist(),trig_ms=(1000*edges(7,2)).tolist(),
  full_scale_V=scale,rms_V=rms(pcm).tolist(),left=stats(pcm[:,0]),right=stats(pcm[:,1]),mix=stats(pcm.mean(axis=1)))
 (root/'report.json').write_text(json.dumps(result,indent=1))
 print(result)
if __name__=='__main__':analyze()

