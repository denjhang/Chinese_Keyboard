from pathlib import Path
import numpy as np, wave,json
root=Path(__file__).resolve().parent
d=json.loads((root/'contact-audit.json').read_text())
ev=d['events']+[[d['duration_ms'],0]]
with wave.open(str(root/'contact-reference.wav')) as w:
 s=w.getframerate()
 x=np.frombuffer(w.readframes(w.getnframes()),'<i2').reshape(-1,w.getnchannels()).mean(1)
rows=[]
for (a,k),(b,_) in zip(ev,ev[1:]):
 if not k or b-a<300:continue
 y=x[(a+100)*s//1000:(b-100)*s//1000]
 mag=abs(np.fft.rfft((y-y.mean())*np.hanning(len(y)),4*s))
 f=np.arange(len(mag))/4
 def peak(h):
  ids=np.where(abs(f-h)<6)[0]
  return ids[mag[ids].argmax()]
 base=f[peak(644.75)]/8
 ids=[peak(base*j) for j in range(1,17)]
 db=20*np.log10(mag[ids]/mag[ids[7]])
 rows.append(dict(start_ms=a+100,end_ms=b-100,peak_Hz=f[ids].tolist(),relative_dB=db.round(2).tolist()))
 print(a,b,db.round(1))
(root/'octave-check.json').write_text(json.dumps(rows,indent=2))
