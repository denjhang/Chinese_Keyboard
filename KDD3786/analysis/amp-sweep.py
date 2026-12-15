from concurrent.futures import ThreadPoolExecutor
import json,subprocess
from pathlib import Path
root=Path(__file__).resolve().parent
cases=[('drawing','none',1),('omit','right',1),('omit','both',1)]
for name,field,factors in [('CL2','F',[.8,1.2]),('RL1','ohm',[.95,1.05]),('RL2','ohm',[.95,1.05]),('QL1','BF',[.5,1.5]),('QL2','BF',[.5,1.5]),('QL3','BF',[.5,1.5]),('QL4','BF',[.5,1.5])]:
    cases.extend((name,field,k) for k in factors)
def run(case):
    args=list(map(str,case))
    out=root/('sensitivity-'+'-'.join(args)+'.bin')
    raw=subprocess.check_output(['node',str(root/'amp-colour.cjs'),*args,str(out)])
    row=json.loads(raw)
    print(args,row['edges'],flush=True)
    return dict(row,file=out.name)
if __name__=='__main__':
    with ThreadPoolExecutor(max_workers=4) as pool:
        rows=list(pool.map(run,cases))
    (root/'amp-sweep-raw.json').write_text(json.dumps(rows,indent=2))
