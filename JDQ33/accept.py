"""Run from JDQ33. --rebuild checks source decks against transient caches."""
from pathlib import Path
import sys, csv, json, subprocess, os, math
os.chdir(Path(__file__).resolve().parent)
def call(*args):
    subprocess.run(args,check=True)
if '--rebuild' in sys.argv:
    for script in ['sweep.py','cross.py','longtest.py','publish.py','beatcheck.py','sounds.py','coupled.py','bass.py','contact.py','listen.py']:
        call(sys.executable,script)
    call('node','compile.cjs')
if '--test' in sys.argv or '--rebuild' in sys.argv:
    call('node','verify.cjs')
    call('node','verify.cjs','--bass')
    call('node','beat-verify.cjs')
    call('node','ui.cjs')
rows=list(csv.DictReader(open('measurements.csv')))
assert [(int(r['key']),int(r['voice'])) for r in rows]==[(k,v) for k in range(1,33) for v in range(1,6)]
def maximum(attr):
    x=[float(r[attr]) for r in rows]
    assert all(math.isfinite(a) for a in x)
    return max(x)
results={n:maximum(n) for n in ['worstPeriodPct','ltPeriodPct','freqPct','rmsPct']}
results['windowPct']=max(abs(float(r['ltWindowRms'])/float(r['windowRms'])-1)*100 for r in rows)
print(results)
assert max(results['worstPeriodPct'],results['ltPeriodPct'],results['freqPct'])<=1
assert max(results['rmsPct'],results['windowPct'])<=10
for i in [1,2]:
    a,b=json.loads(Path(f'long-{i}.json').read_text())
    for key in a:assert abs(b[key]/a[key]-1)<=dict(c1=.05,rms=.10).get(key,.01)
wasm=json.loads(Path('wasm-report.json').read_text())
assert wasm['seconds']<80 and wasm['all']['count']==160 and wasm['all']['cents']<10 and wasm['all']['rmsPct']<5
assert wasm['lfoPct']<=5 and wasm['holdout']['count']==115
ui=json.loads(Path('ui-report.json').read_text())
assert ui['buffers']==640 and not ui['errors'] and ui['exports']==2 and ui['pick']=='BG4'
assert ui['bassIndependent'] and len(ui['clock'])>=4 and ui['beatModes']==6
def read_table(file,count):
    with open(file+'.csv') as h:table=list(csv.DictReader(h))
    assert len(table)==count
    return table
def peak(table,key):
    v=[float(r[key]) for r in table]
    assert all(math.isfinite(x) and x>=0 for x in v)
    return max(v)
bass=read_table('bass',160)
assert [(int(r['key']),int(r['voice'])) for r in bass]==[(k,v) for k in range(1,33) for v in range(1,6)]
assert max(peak(bass,n) for n in ('freqPct','ngPeriodPct','ltPeriodPct'))<1 and peak(bass,'rmsPct')<10
contact=json.loads(Path('contact.json').read_text())
assert len(contact)==2
for x in contact:
    assert x[1][2]>3*max(x[0][2],x[2][2])
    assert min(x[0][3],x[2][3])>max(x[0][2],x[2][2])
assert all(abs(a[1]/b[1]-1)<.1 for a,b in zip(*contact))
bw=json.loads(Path('bass-wasm-report.json').read_text())
assert bw['seconds']<80 and bw['all']['count']==160 and bw['all']['cents']<10 and bw['all']['rmsPct']<5
beat=json.loads(Path('beat-report.json').read_text())
assert beat['patterns']==18 and beat['clips']==65 and beat['timingPct']<1 and beat['playbackRmsPct']<5
bursts=read_table('bursts',65)
joint=read_table('coupled',6)
assert peak(bursts,'rmsPct')<10 and min(float(x['correlation']) for x in bursts)>.95
assert peak(joint,'timePct')<1 and peak(joint,'J9rmsPct')<10 and peak(joint,'widthPct')<10
assert {(int(x['meter']),int(x['mode'])) for x in joint}=={(m,j) for m in [2,3,4] for j in [0,1]}
extra=dict(bassPaths=len(bass),frequencyPct=peak(bass,'freqPct'),rmsPct=peak(bass,'rmsPct'),burstPct=peak(bursts,'rmsPct'),jointPct=peak(joint,'J9rmsPct'))
Path('accompaniment-report.json').write_text(json.dumps(extra,indent=2))
print(extra)
Path('spice-report.json').write_text(json.dumps(dict(paths=len(rows),**results),indent=2))
print('PASS: melody, held bass, rhythm, reduced-order realtime, browser')
