"""All isolated key presses. Run under Linux/WSL from the spice directory."""
import re,sys,subprocess,math,csv,tempfile,os,json,shutil
from pathlib import Path
root=Path(__file__).resolve().parent
targets=json.loads((root.parent/'ladder.json').read_text())
subprocess.run([sys.executable,str(root/'osc.py'),'21'],check=True)
deck=(root/'oscillator.cir').read_text()
rows=[]
runtime=root/'runtime/usr'
if runtime.exists():
 os.environ['LD_LIBRARY_PATH']=str(runtime/'lib/x86_64-linux-gnu')
 os.environ['SPICE_LIB_DIR']=str(root/'config')
 exe=str(runtime/'bin/ngspice')
else:exe=shutil.which('ngspice')
with tempfile.TemporaryDirectory() as td:
 dest=Path(td)
 for entry in targets:
  key=entry['key']
  s=re.sub(r'^(SK(\d+) K\d+ 0 )\w+',lambda m:m[1]+('press' if int(m[2])==key else '0'),deck,flags=re.M)
  assert s.count(' press 0 mSK')==1
  (dest/'key.cir').write_text(s)
  out=subprocess.run([exe,'-n','-b','key.cir'],cwd=td,capture_output=True,check=True)
  if b'aborted' in out.stdout+out.stderr:raise RuntimeError(key)
  edges=[];tail=[];prev=None
  with (dest/'oscillator.dat').open() as f:
   next(f)
   for line in f:
    t,x,*_=map(float,line.split())
    if prev and prev[1]<4.5<=x and .002<t<.019:
     edges.append(prev[0]+(t-prev[0])*(4.5-prev[1])/(x-prev[1]))
    prev=t,x
    if t>.022:tail.append(x)
  assert len(edges)>10 and max(tail)-min(tail)<.001,key
  hz=(len(edges)-1)/(edges[-1]-edges[0])/16
  rows.append([key,entry['target'],hz,1200*math.log2(hz/entry['target']),max(tail)-min(tail)])
assert all(a[2]>b[2] for a,b in zip(rows,rows[1:]))
with (root/'keys.csv').open('w',newline='') as f:
 w=csv.writer(f);w.writerow(['SK','target_Hz','isolated_F1_Hz','error_cents','released_pp_V']);w.writerows(rows)
print(rows[0],rows[20],rows[-1],max(abs(r[3]) for r in rows))
