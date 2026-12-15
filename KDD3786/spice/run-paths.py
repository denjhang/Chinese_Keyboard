"""Run from the model directory. Resume only verified, matching decks."""
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
from hashlib import sha256
import subprocess,json,sys,time
root=Path(__file__).resolve().parent
rows=json.loads((root.parent/'analysis/paths-factorial.json').read_text())['rows']
def run(row):
 tag=row['tag']
 deck=root/f'paths-{tag}.cir'
 log=deck.with_suffix('.log')
 dat=deck.with_suffix('.dat')
 stamp=deck.with_suffix('.ok')
 def digest(p):return sha256(p.read_bytes()).hexdigest()
 fingerprint=digest(deck)
 if stamp.exists() and dat.exists() and stamp.read_text()==fingerprint+' '+digest(dat):
  print('verified',tag,flush=True)
  return
 start=time.monotonic()
 print('running',tag,flush=True)
 subprocess.run(['powershell.exe','-NoProfile','-ExecutionPolicy','Bypass','-File',str(root/'run-win.ps1'),deck.name],stdout=subprocess.DEVNULL,check=True)
 msg=log.read_text(errors='replace')
 assert 'non-increasing' not in msg and 'ngspice-41 done' in msg and digest(deck)==fingerprint
 with dat.open() as f:
  assert len(next(f).split())==15
  for i,line in enumerate(f):pass
  assert i in (215999,216000) and abs(float(line.split()[0])-4.5)<.000022,(i,line)
 stamp.write_text(fingerprint+' '+digest(dat))
 print('done',tag,round(time.monotonic()-start,1),flush=True)
with ThreadPoolExecutor(max_workers=2) as pool:
 list(pool.map(run,[r for r in rows if not sys.argv[1:] or r['tag'] in sys.argv[1:]]))
