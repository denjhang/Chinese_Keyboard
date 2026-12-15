from pathlib import Path
from collections import Counter, defaultdict
import sys,json,re
root=Path(__file__).resolve().parent
doc=json.loads((Path(sys.argv[1]) if len(sys.argv)>1 else root/'fixtures/legacy.json').read_text(encoding='utf-8-sig'))
def require(ok,detail):
    if not ok:
        raise ValueError(detail)
require(doc['title']=='Jiaying SDQ-1','Unexpected project title')
sheet,=doc['schematics']
require(sheet['title']=='SDQ-1','Unexpected sheet title')
shapes=sheet['dataStr']['shape']
# Reconstruct terminals from the serialized schematic, independently of the drawing code.
parent={}; wires=[]; labels={}; dots=set(); terminals={}; frames=[]
# gId positions for the compressed records used by this sheet, including LIB children.
id_fields={'LIB':6,'T':15,'PL':6,'PG':6,'R':11,'P':7,'W':6,'J':5}
ids=set()
# The standard S901x symbols use B=1, E=2, C=3. The other named pins
# follow the numbering of the switches, jack and diodes drawn on this sheet.
pin_numbers={'B':'1','E':'2','C':'3','A':'1','K':'2','a':'1','b':'2','c':'3',
             'TIP':'1','NC':'2','SLEEVE':'3'}
def find(a):
    parent.setdefault(a,a)
    if parent[a]!=a:parent[a]=find(parent[a])
    return parent[a]
def join(a,b):
    parent[find(b)]=find(a)
def coord(x,y):return (float(x),float(y))
for s in shapes:
    for item in s.split('#@$'):
        fields=item.split('^^',1)[0].split('~')
        if fields[0] in id_fields:
            gid=fields[id_fields[fields[0]]].strip()
            require(gid and gid not in ids,f'Missing or duplicate gId {gid!r}')
            ids.add(gid)
    t=s.split('~')
    if t[0]=='W':
        nums=list(map(float,t[1].split()))
        require(len(nums)>=4 and len(nums)%2==0,f'Invalid wire coordinates {t[1]}')
        pts=list(zip(nums[::2],nums[1::2]))
        for a,b in zip(pts,pts[1:]):
            join(a,b);wires.append((a,b))
    if t[0]=='J':
        dot=coord(*t[1:3])
        require(dot not in dots,f'Duplicate junction {dot}')
        dots.add(dot)
    if t[0]!='LIB':continue
    sub=s.split('#@$')[1:]
    if any('frame_title' in i for i in sub):
        frames.append(next(i.split('~')[12] for i in sub if 'frame_title' in i))
        continue
    ref,=[i.split('~')[12] for i in sub if i.startswith('T~P~')]
    value,=[i.split('~')[12] for i in sub if i.startswith('T~N~')]
    require(ref not in labels,f'Duplicate reference {ref}')
    labels[ref]=value
    for i in sub:
        if not i.startswith('P~'):continue
        pin=i.split('^^')
        header=pin[0].split('~')
        pos=coord(*header[4:6])
        name=pin[3].split('~')[4]
        require(coord(*pin[1].split('~'))==pos,f'Pin connection point mismatch {ref}.{name}')
        expected=pin_numbers.get(name,name)
        require(header[3]==pin[4].split('~')[4]==expected,
                f'Pin number mismatch {ref}.{name}, expected {expected}')
        require((ref,name) not in terminals,f'Duplicate terminal {ref}.{name}')
        terminals[ref,name]=pos
# Split only at explicit points. Two wires crossing in their interiors
# without a junction remain electrically independent.
degree=Counter(terminals.values())
points=set(parent) | dots | set(degree)
for a,b in wires:
    require(a!=b and (a[0]==b[0] or a[1]==b[1]),f'Invalid wire {a} -> {b}')
    for pos in points:
        if all(min(x,y)<=z<=max(x,y) for x,y,z in zip(a,b,pos)):
            join(a,pos)
            degree[pos]+=1 if pos in (a,b) else 2
required_dots={pos for pos,n in degree.items() if n>2}
require(dots==required_dots,f'Junction mismatch, missing {required_dots-dots}, extra {dots-required_dots}')
expect={}
def add(ref,nets,roles=None):
    for name,net in zip(roles or map(str,range(1,len(nets)+1)),nets,strict=True):
        expect[ref,name]=net
for l in (root.parent/'SDQ-1.cir').read_text().splitlines()[2:]:
    if not l or l[0]=='.':continue
    key,a,b,*rest=l.split()
    if key.startswith('Q'):add(key[1:],[a,b,rest[0]],'CBE')
    elif key.startswith('Rkey'):add('S'+key[4:],[a,b])
    elif key in ['R1W1','R1W2']:add('1RW'+key[-1],[a,a,b])
    elif re.match(r'[RCD][12]_',key):
        if key in ('C1_2','C1_8','C1_12','R1_10','R1_13','R1_18'):a,b=b,a
        add(key[1]+key[0]+key[3:],[a,b],'AK' if key.startswith('D') else None)
    elif key in ('Vbat','RY','RK2'):add(dict(Vbat='BT1',RY='Y',RK2='K2')[key],[b,a] if key=='RK2' else [a,b])
    elif key not in ['RJ','RK1a','RK1c','RW1a','RW1b']:raise ValueError(l)
add('J',['jack','battery','0'],['TIP','NC','SLEEVE'])
add('K1',['c5','k1','c8'],'abc')
add('W1',['top','w','0'])
require(set(terminals)==set(expect),set(terminals)^set(expect))
nets=defaultdict(set);physical=defaultdict(set)
for pin,pos in terminals.items():
    net=expect[pin];nets[net].add(find(pos));physical[find(pos)].add(net)
require(all(len(x)==1 for x in nets.values()),{k:v for k,v in nets.items() if len(v)>1})
require(all(len(x)==1 for x in physical.values()),[x for x in physical.values() if len(x)>1])
require(set(physical)=={find(a) for a in parent},'Wire without terminals')
require(frames==['Jiaying SDQ-1'],'Unexpected drawing frame')
require(len(labels)==116 and len(terminals)==248 and len(nets)==65,'Unexpected schematic counts')
print(json.dumps(dict(parts=len(labels),pins=len(terminals),nets=len(nets),wires=len(wires),junctions=len(dots),frames=frames,netlist='PASS',connections={n:sorted('.'.join(k) for k,v in expect.items() if v==n) for n in sorted(nets)},values=labels),indent=2))


