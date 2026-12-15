"""R11 supply sensitivity. Run from the project root, then node analysis/r11.cjs."""
import json, subprocess, os
from shutil import which
from full import root, generate
parts=json.loads((root.parent/'KDD3786.json').read_text(encoding='utf8'))['parts']
r=parts['R11']
assert r['nets']==['V9','V8']
base=r['params']['ohm']
for label,k in [('low',.95),('nom',1),('high',1.05)]:
    name='r11-'+label
    r['params']['ohm']=base*k
    deck=generate(parts=parts,speaker='shared',ms=35,step=2)
    lines=[]
    for line in deck.splitlines():
        if line.startswith('linearize '):line='linearize v(v9) v(v8) v(lsp) v(rsp) v(clk1)'
        if line.startswith('wrdata '):line=f'wrdata {name}.dat v(v9) v(v8) v(v9,lsp) v(v9,rsp) v(clk1)'
        lines.append(line)
    (root/(name+'.cir')).write_text('\n'.join(lines)+'\n',encoding='ascii')
    cmd=['powershell.exe','-NoProfile','-ExecutionPolicy','Bypass','-File','run-win.ps1',name+'.cir'] if os.name=='nt' else [which('ngspice'),'-b','-o',name+'.log',name+'.cir']
    subprocess.run(cmd,cwd=root,check=True)
    assert 'ngspice-' in (root/(name+'.log')).read_text(errors='replace')
    assert len((root/(name+'.dat')).read_text().splitlines())==17502
