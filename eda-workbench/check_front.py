"""Check JDQ-33's saved first two sheets against the original and the normalized netlist."""
import re,json
from check import root,load,audit,check
p=root/'JDQ33'/'eda'
original=load(p/'before-layout'/'Jiaying-JDQ-33.json')
now=load(p/'Jiaying-JDQ-33.json')
ids=load(p/'page-identities.json')
check(ids['name']==original['title']==now['title'],'wrong project')
def frame(s):
    f,=[x for x in s if '~frame_title' in x and x.startswith('LIB~')]
    f=re.sub(r'^(LIB(?:~[^~]*){9}~)[a-f0-9]{16}~',r'\1~',f)
    return [v.removesuffix('pinpart') if v.startswith(('T~N~','T~P~')) else v for v in f.split('#@$')]
def validate(doc):
    temp=p/'readback'/('legacy-candidate.json' if doc is original else 'candidate.json')
    temp.write_text(json.dumps(doc),encoding='utf8')
    return audit('JDQ33',temp)
def endpoints(d):return {k:sorted(v) for k,v in d['connections'].items()}
spec=[{'VCC','GND','VREG','R_REG'},{'VREG','TAP0','C3','C4','GND'}]
res=[]
for i,ports in enumerate(spec):
    page=ids['pages'][i];uid=page['uuid']
    a,b=[load(p/folder/(uid+'.json')) for folder in ('before-layout','readback')]
    title=now['schematics'][i]['title']
    check(a['head']['uuid']==b['head']['uuid']==uid and title==page['title'],title)
    check(frame(a['shape'])==frame(b['shape']),'frame',title)
    flags=lambda d:[x.split('^^')[2].split('~')[0] for x in d['shape'] if x.startswith('F~')]
    check(sorted(flags(b))==sorted(ports),'unexpected or duplicated port',title,flags(b))
    original['schematics'][i]['dataStr']=a
    now['schematics'][i]['dataStr']=b
    res.append(dict(title=title,uuid=uid,before=len(flags(a)),after=len(flags(b)),ports=flags(b)))
old,new=validate(original),validate(now)
check(endpoints(old)==endpoints(new),'connectivity changed')
for i,r in enumerate(res):r.update(new['pages'][i])
out=dict(name=ids['name'],verified_editor_sheets=res,remaining_pages='local only',frames='PASS',pin_equivalence='PASS')
(p/'layout-audit.json').write_text(json.dumps(out,indent=2),encoding='utf8')
print(json.dumps(out))
