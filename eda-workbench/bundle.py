"""Assemble the four independent local .json sources, audit reports and component manifests."""
from pathlib import Path
import zipfile,hashlib,sys,subprocess,re
from check import root,load,audit
subprocess.run([sys.executable,'-B',str(Path(__file__).with_name('report.py'))],check=True)
where=Path(__file__).resolve().parent
archive=where/'Keyboard-Standard-Schematics.zip'
with zipfile.ZipFile(archive,'w',zipfile.ZIP_DEFLATED,compresslevel=8) as z:
    for folder in ('JDQ33','KDD3786','JDQ49','JDQ49A'):
        audit(folder)
        d=root/folder/'eda'
        title=load(d/'modules.json')['title'].replace(' ','-')
        extras=('catalog.csv','catalog.json','CATALOG.md','rail-sensitivity.csv') if folder=='JDQ33' else ()
        for f in (title+'.json','components.csv','audit.json','modules.json','README.md',*extras):
            if f=='README.md':
                s=re.sub(r'\[([^\]]+)\]\(\.\./([^)]+)\)',r'\1（原始资料 `\2`）',(d/f).read_text(encoding='utf8'))
                z.writestr(title+'/'+f,s)
            else:z.write(d/f,title+'/'+f)
with zipfile.ZipFile(archive) as z:assert len(z.namelist())==24 and z.testzip() is None
print(archive.name,hashlib.sha256(archive.read_bytes()).hexdigest())
