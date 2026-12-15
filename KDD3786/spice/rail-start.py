"""Short start-up convergence, separate from six held windows."""
from pathlib import Path
import subprocess,json,numpy as np
root=Path(__file__).resolve().parent
base=(root/'paths-base.cir').read_text()
assert '4500m 0 4u' in base
def metrics(x):
    high=x[:,2]-x[:,6]<.5
    sat=(x[:,9]-x[:,6]>.5)&(x[:,9]-x[:,2]>.1)
    return dict(positive_pct=100*high.mean(),negative_pct=100*(x[:,6]<.5).mean(),both_pct=100*(sat&high).mean(),
       vbc_max_V=(x[:,9]-x[:,2]).max(),speaker_rms_V=np.sqrt(np.mean((x[:,2,None]-x[:,4:6])**2,axis=0)).tolist())
report={}
for step in [4,2,1]:
    name='rail-start'+str(step)
    deck=base.replace('4500m 0 4u',f'10m 0 {step}u').replace('paths-base.dat',name+'.dat')
    (root/(name+'.cir')).write_text(deck,encoding='ascii')
    subprocess.run(['powershell.exe','-NoProfile','-ExecutionPolicy','Bypass','-File',str(root/'run-win.ps1'),name+'.cir'],check=True,stdout=subprocess.DEVNULL)
    x=np.loadtxt(root/(name+'.dat'),skiprows=1)
    assert x.shape==(481,15) and np.max(abs(x[:,0]*48000-np.arange(len(x))))<.0001
    report[str(step)]=metrics(x[1:,1:])
report['wasm']=metrics(np.fromfile(root.parent/'analysis/rail-base.bin','<f4').reshape(-1,15)[:480].astype(float))
for name,row in report.items():
    print(name,row)
    assert row['negative_pct']==0 and abs(row['both_pct']-row['positive_pct'])<.5
    row['delta_pp']=row['positive_pct']-report['1']['positive_pct']
    row['level_delta_pct']=(100*(np.array(row['speaker_rms_V'])/report['1']['speaker_rms_V']-1)).tolist()
(root/'rail-start.json').write_text(json.dumps(report,indent=2,allow_nan=False))
