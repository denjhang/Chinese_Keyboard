"""Rebuild and audit JDQ49. Use --fresh to ignore the matched solver caches."""
import os,sys,json,subprocess,csv
from pathlib import Path
os.chdir(Path(__file__).resolve().parent)
if not __debug__:raise RuntimeError('Run without -O')
if '--fresh' in sys.argv:os.environ['JDQ49_FRESH']='1'
for stage in ['lfo','sweep','sustain','longrun','verify','ui']:
    print('>>',stage,flush=True)
    subprocess.run([sys.executable,'-u',stage+'.py'],check=True)
    if stage=='verify':subprocess.run(['node','listen.cjs'],check=True)
root=Path('active')
def load(name):return json.loads(Path(name).read_text())
measure=load(root/'report.json')
ui=load('ui-report.json')
assert not ui['preview'] and ui['count']==784 and ui['errors']==[]
assert ui['groups']==5 and len(ui['video'])==4 and ui['width']==390
assert measure['excluded']==0 and measure['keys']==49 and measure['paths']==196
with (root/'paths.csv').open() as f:
    records=list(csv.DictReader(f))
assert {(int(r['key']),int(r['mode'])) for r in records}=={(k,m) for k in range(1,50) for m in range(4)}
for result in load(root/'long.json'):
    assert len(result['rms'])==4 and min(result['rms'])>.005
    if result['solver']=='ngspice':
        err=[abs(float(row['rtV'])/result['rms'][int(row['mode'])]-1)*100
             for row in records if int(row['key'])==result['key']]
        print('long RMS %',result['key'],err)
        assert max(err)<5
print('JDQ49 active model: PASS',measure)
