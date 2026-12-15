from pathlib import Path
import json
import numpy as np
root=Path(__file__).resolve().parent
run=json.loads((root/'filter-run.json').read_text())
fs=run['opt']['rate']
for row in run['results']:
    trace=np.fromfile(root/f"filter-{row['ratio']}.bin",'<f4').reshape(-1,4)[fs//10:].astype(float)
    assert len(trace)==int(.4*fs) and np.isfinite(trace).all()
    for key,x in zip(['PICK','LP','MELODY','V9-RSP'],trace.T):
        y=x-x.mean()
        a=np.abs(np.fft.rfft(y*np.hanning(len(y)),4*fs))
        row[key]=dict(ac_rms_V=float(y.std()),H4_H1_dB=float(20*np.log10(a[2400:2800].max()/a[600:700].max())))
    print(row['ratio'],row['MELODY'],row['V9-RSP'])
(root/'filter-study.json').write_text(json.dumps(run,indent=2,allow_nan=False))
