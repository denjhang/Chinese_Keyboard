"""JDQ-49A three layers. --fresh reruns both SPICE solvers."""
from pathlib import Path
import json,csv,sys,subprocess as sp,os
os.chdir(Path(__file__).resolve().parent)
if not __debug__:raise Exception('Enable assertions')
fresh='--fresh' in sys.argv
if fresh:os.environ['JDQ49A_FRESH']='1'
def run(file):
    print('>>',file,flush=True)
    sp.run([sys.executable if file.endswith('.py') else 'node',file],check=True)
for script,cache in [('rhythm','tempo.json'),('switches','matrix.json'),('percussion','drum.npy'),('lfo','lfo.json')]:
    if fresh or not Path(cache).exists():run(script+'.py')
for stage in ['pack.py','sweep.py','sustain.py','longrun.py','verify.py','listen.cjs','ui.py']:run(stage)
def load(file):return json.loads(Path(file).read_text(encoding='utf8'))
stats=load('active/report.json')
browser=load('ui-report.json')
beats=load('rhythm-report.json')
assert stats['paths']==196 and stats['excluded']==0
assert browser['count']==392 and browser['errors']==[] and len(browser['checks'])==9
assert len(load('tempo-rt.json'))==15
with open('active/sustain.csv') as f:rows=list(csv.DictReader(f))
assert {(int(r['key']),int(r['mode'])) for r in rows}=={(j,m) for j in range(1,50) for m in range(4)}
longErrors=[]
for result in load('active/long.json'):
    assert min(result['rms'])>.005
    if result['solver']=='ngspice':
        for row in rows:
            if int(row['key'])==result['key']:
                longErrors.append(abs(float(row['rtV'])/result['rms'][int(row['mode'])]-1)*100)
assert len(longErrors)==8 and max(longErrors)<5,longErrors
print('PASS',stats,'max long RMS %',max(longErrors))
Path('acceptance.json').write_text(json.dumps(dict(voice=stats,longErrors=longErrors,tempoPct=beats['maxPct'],browser=browser),indent=2))
