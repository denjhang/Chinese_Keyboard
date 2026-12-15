"""Reconstruct each page from its serialized pins and wires and merge only matching label names."""
from pathlib import Path
import json,sys,subprocess
import re
from decimal import Decimal
from collections import Counter,defaultdict
root=Path(__file__).resolve().parent
def read(name):
    return json.loads((root/name).read_text(encoding='utf-8-sig'))
def check(ok,detail):
    if not ok:raise ValueError(detail)
def point(x,y):return (float(x),float(y))
def border(doc):
    f,=[s for s in doc['shape'] if s.startswith('LIB~') and 'frame_title' in s]
    return f
def frame_content(frame):
    # The editor owns the page number and instance ID, including on freshly saved pages.
    chunks=frame.split('#@$')
    require_fields=chunks[0].split('~')
    check(require_fields[6]=='frame_lib_1','Expected a native frame')
    # applySource can strip the trailing pinpart marker on the two hidden fields.
    def normalize(s):
        if s.startswith(('T~N~','T~P~')) and s.split('~')[13]=='0' and s.endswith('~pinpart'):
            return s[:-7]
        return s
    return Counter(normalize(s) for s in chunks[1:] if not s.endswith(('~frame_sheet','~frame_date')))
master_border=border(read('fixtures/original.json')['schematics'][0]['dataStr'])
child_border=border(read('native-page-template.json'))
def library(s):
    fields=s.split('#@$')[1:]
    ref,=[t.split('~')[12] for t in fields if t.startswith('T~P~')]
    val,=[t.split('~')[12] for t in fields if t.startswith('T~N~')]
    return ref,val,[q for q in fields if q.startswith('P~')]
def pin(p):
    seg=p.split('^^');h=seg[0].split('~');a=point(*h[4:6])
    check(a==point(*seg[1].split('~')) and h[3]==seg[4].split('~')[4],p[:100])
    return seg[3].split('~')[4],h[3],a
original=read('fixtures/legacy.json')['schematics'][0]['dataStr']
symbols={}
resistors=read('resistor-values.json')
inventory=read('resistor-stock.json')
check(set(resistors)=={'2R'+str(n) for n in range(1,29)},'Expected 28 key resistors')
for s in original['shape']:
    if not s.startswith('LIB~') or 'frame_title' in s:continue
    ref,value,pins=library(s)
    if re.fullmatch(r'(?:[12]R[0-9]+|1RW[12]|W1)',ref):
        raw=value.rstrip('*')
        ohms=Decimal(raw.rstrip('rk'))*(1000 if raw.endswith('k') else 1)
        if ref in resistors:ohms=Decimal(resistors[ref])
        if re.fullmatch('[12]R[0-9]+',ref):
            check(inventory[str(int(ohms))]['stock']>0,('No confirmed 0603 option',ref,ohms))
        value=format((ohms/1000 if ohms>=1000 else ohms).normalize(),'f')+('k' if ohms>=1000 else 'r')
    symbols[ref]=(value,{pin(p)[:2] for p in pins},s.split('~')[7:9])
refnets=json.loads(subprocess.check_output([sys.executable,'-B',str(root/'verify.py'),str(root/'fixtures/legacy.json')]))['connections']
check(refnets==read('verification.json')['connections'],'SPICE baseline has changed')
alias=dict(VCC='vcc',GND='0',VREG='reg',VBIAS='vr',KEY_BUS='keys',PITCH='tap0',TAP10='tap10',TAP20='tap20',
           TRIM='trim',OSC_OUT='c4',TONE_A='c5',DIV_LINK='c6',TONE_B='c8')
file=Path(sys.argv[1]).resolve() if len(sys.argv)>1 else root/'Jiaying-SDQ-1-public.json'
project=read(file)
check(project['title']=='Jiaying SDQ-1','Wrong project')
pages=project['schematics']
catalog=read('catalog.json') if (root/'catalog.json').exists() else {}
uses_catalog=any('Supplier Part`C455278`' in s or 'Supplier Part`C130239`' in s or 'Supplier Part`C97444`' in s
                 for p in pages for s in p['dataStr']['shape'])
if uses_catalog:check(set(catalog)==set(symbols),'Part table incomplete')
check([p['title'] for p in pages]==['01 Power','02 Keyboard','03 Vibrato','04 Oscillator','05 Dividers','06 Audio'],'Unexpected page list')
parent={}
def find(x):
    parent.setdefault(x,x)
    if parent[x]!=x:parent[x]=find(parent[x])
    return parent[x]
def union(a,b):
    parent[find(a)]=find(b)
labels=defaultdict(list);terminals={};stats=[];allrefs=set();allpoints=set()
for i,page in enumerate(pages):
    doc=page['dataStr'];title=page['title']
    frames=[];dots=set();degree=Counter();lines=[];refs=set();used=set();ids=set();ports=[];coordpins=set()
    for s in doc['shape']:
        f=s.split('~')
        for obj in s.split('#@$'):
            sub=obj.split('^^')[0].split('~')
            idx={'LIB':6,'T':15,'P':7,'W':6,'J':5,'PL':6,'R':11,'F':5,'PG':6,'PT':6,'A':7,'E':8}.get(sub[0])
            if idx is not None:
                k=sub[idx]
                check(k and k not in ids,(title,'duplicate object ID',k));ids.add(k)
        if f[0]=='LIB':
            if 'frame_title' in s:
                frames.append(s);continue
            ref,value,pins=library(s)
            check(ref not in allrefs,('duplicate',ref))
            if uses_catalog:
                spec=catalog[ref]
                props=f[3].split('`')
                attrs=dict(zip(props[::2],props[1::2]))
                check(value==spec['label'] and spec['original']==symbols[ref][0],('label',ref))
                check(attrs.get('Supplier Part')==spec['code'] and attrs.get('Manufacturer Part')==spec['model'] and attrs.get('package')==spec['package'],('part',ref,attrs))
                check(f[7:9]==[spec['footprint'],spec['symbol']] and all(re.fullmatch('[0-9a-f]{32}',v) for v in f[7:9]),('library ID',ref))
                check({pin(p)[:2] for p in pins}=={(n,k) for k,n,_ in spec['pins']},('pinout',ref))
            else:check((value,{pin(p)[:2] for p in pins},f[7:9])==symbols[ref],('symbol',ref))
            allrefs.add(ref);refs.add(ref)
            for p in pins:
                name,number,a=pin(p)
                if uses_catalog:
                    # Compare electrical functions with the original SPICE diagram even where pad numbers differ.
                    if ref.startswith('1D'):check(name=={'1':'K','2':'A'}[number],('diode',ref))
                    if ref.startswith('BG'):check(name=={'3':'C','1':'B','2':'E'}[number],ref)
                    old_number=({'1':'3','2':'1','3':'2'} if ref=='J' else {'1':'2','2':'1'} if ref=='1C13' or ref.startswith('1D') else {}).get(number,number)
                    check([number,name,old_number] in spec['pins'],('mapping',ref,number,name))
                    name,=[n for n,k in symbols[ref][1] if k==old_number]
                check(a not in coordpins,(title,'overlapping pins',a));coordpins.add(a)
                terminals[ref+'.'+name]=(i,a);degree[a]+=1
        elif f[0]=='W':
            vals=[float(q) for q in f[1].split()]
            pts=list(zip(vals[::2],vals[1::2],strict=True))
            for a,b in zip(pts,pts[1:]):
                check((a[0]==b[0])!=(a[1]==b[1]),('invalid line',s))
                lines.append((a,b));degree[a]+=0;degree[b]+=0
        elif f[0]=='F':
            a=point(*f[2:4]);name=s.split('^^')[2].split('~')[0]
            check(name and a==point(*s.split('^^')[1].split('~')) and a not in ports,('bad port',s))
            labels[name].append(title);ports.append(a);degree[a]+=1;union((i,a),name)
        elif f[0]=='J':
            a=point(*f[1:3]);check(a not in dots,('duplicate dot',a));dots.add(a)
        else:check(f[0]=='T',('unexpected record',f[0]))
    check(len(frames)==1 and 'R~0~-806~~~1149~806~' in frames[0] and 'frame_innerbox' in frames[0] and 'frame_hitarea' in frames[0],('native border',title))
    expected_border=master_border if not i else child_border.replace('~Sheet_1~','~'+title+'~')
    check(frame_content(frames[0])==frame_content(expected_border),('changed native frame or title',title))
    if not i:
        for item in ['Jiaying SDQ-1','Denjhang','Your Company','2026-01-04']:
            check('~'+item+'~' in frames[0],('title block',item))
    pts=set(degree)|dots
    for a,b in lines:
        chain=sorted(p for p in pts if all(min(x,y)<=v<=max(x,y) for x,y,v in zip(a,b,p)))
        for x,y in zip(chain,chain[1:]):
            check((x,y) not in used,(title,'duplicate wire',x,y));used.add((x,y))
            degree[x]+=1;degree[y]+=1;union((i,x),(i,y))
    for a,k in degree.items():
        check(k>1,(title,'free endpoint',a))
        check(15<=a[0]<=1135 and -790<=a[1]<=-100 and not any(v%5 for v in a),(title,'off-grid or outside',a))
        allpoints.add((i,a))
    check(dots=={p for p,k in degree.items() if k>2},(title,'junctions',dots^{p for p,k in degree.items() if k>2}))
    stats.append(dict(title=title,parts=len(refs),wires=len(lines),ports=len(ports),junctions=len(dots)))
check(allrefs==set(symbols),'Missing components')
check(len(terminals)==248,'Pin count mismatch')
for k,v in labels.items():check(len(v)>=2,('unmatched label',k))
actual=defaultdict(set)
for t,p in terminals.items():actual[find(p)].add(t)
check(set(actual)=={find(p) for p in allpoints},'Wire or port without terminals')
wanted={frozenset(g) for g in refnets.values()};observed=set(map(frozenset,actual.values()))
check(wanted==observed,('Missing or merged groups',wanted-observed,observed-wanted))
check(set(labels)==set(alias),'Label names changed')
for name,net in alias.items():
    check(actual[find(name)]==set(refnets[net]),('Label on wrong net',name,net))
print(json.dumps(dict(pages=stats,parts=len(allrefs),pins=len(terminals),nets=len(actual),netlist='PASS',labels=labels,alias=alias),indent=2))
