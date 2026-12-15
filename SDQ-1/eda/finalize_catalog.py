"""Assemble the complete saved page captures only after library and text checks."""
from pathlib import Path
from zipfile import ZipFile,ZIP_DEFLATED
import json,sys,subprocess,hashlib
here=Path(__file__).resolve().parent
def read(path):return json.loads((here/path).read_text(encoding='utf8'))
def require(ok,message):
    if not ok:raise ValueError(message)
plan=read('Jiaying-SDQ-1-library.json')
catalog=read('catalog.json')
require(len(catalog)==116,'Wrong BOM size')
def fields(shape):
    return [s.split('~')[12] for s in shape if s.startswith('T~L~')]
for i,page in enumerate(plan['schematics'],1):
    saved=read(f'readback/catalog-{i}.json')
    d=saved['dataStr']
    require(saved['title']==page['title'] and d['head']['uuid']==page['dataStr']['head']['uuid'],page['title'])
    require(set(fields(page['dataStr']['shape']))<=set(fields(d['shape'])),(page['title'],'notes'))
    page['dataStr']=d
tmp=here/'readback'/'catalog-combined.json'
tmp.write_text(json.dumps(plan,ensure_ascii=False,indent=2),encoding='utf8')
def run(script,*args):return subprocess.check_output([sys.executable,'-B',str(here/script),*args])
stats=json.loads(run('verify_modules.py',str(tmp)))
require(stats['netlist']=='PASS' and stats['parts']==116 and stats['pins']==248 and stats['nets']==65,'Connection mismatch')
for i,page in enumerate(plan['schematics'],1):
    (here/f'readback/{i}.json').write_text(json.dumps(page,ensure_ascii=False),encoding='utf8')
print(run('report_modules.py','--readback').decode(errors='replace'))
archive=here/'Jiaying-SDQ-1-Standard.zip'
source=here/'Jiaying-SDQ-1-readback.json'
require(read(source)['schematics']==plan['schematics'],'Readback not current')
with ZipFile(archive,'w',ZIP_DEFLATED,compresslevel=9) as z:
    z.write(source,'Jiaying-SDQ-1.json')
    for name in ('catalog.csv','catalog.json','verified-modules.json','resistor-bom.csv','resistor-sweep.csv'):
        z.write(here/name,name)
    notes=(here/'CATALOG.md').read_text(encoding='utf8').replace('Jiaying-SDQ-1-library.json','Jiaying-SDQ-1.json')
    notes=notes.replace('[说明书](../佳莺SDQ-1说明书带原理图.pdf)','佳莺 SDQ-1 说明书').replace('[校验脚本](verify_modules.py)','项目校验脚本')
    z.writestr('CATALOG.md',notes)
with ZipFile(archive) as z:
    require(z.testzip() is None,'Bad archive')
    require(json.loads(z.read('Jiaying-SDQ-1.json'))==plan,'Archived source mismatch')
print(archive,hashlib.sha256(archive.read_bytes()).hexdigest())
