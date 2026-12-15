from pathlib import Path
from standard import standard
import json, hashlib, itertools, collections, re
root=Path(__file__).resolve().parent
project=json.loads((root/'original.json').read_text(encoding='utf8'))
p=json.loads((root.parent/'spice-params.json').read_text())
d=project['schematics'][0]['dataStr']
H=1160
W=2640
d['BBox']=dict(x=0,y=-H,width=W,height=H)
d['canvas']='CA~3000~1600~#FFFFFF~yes~#CCCCCC~5~1000~1000~line~5~pixel~5~0~0'
S=d['shape']=[]
ids=itertools.count(10000,10)
def uid():return 'gge'+str(next(ids))
def Y(y):return y-H
def pt(x,y):return f'{x} {Y(y)}'
def xy(seq):return ' '.join(pt(x,y) for x,y in zip(seq[::2],seq[1::2]))
ink='#823337';navy='#15365C';teal='#06796F';pale='#9FB4C3'
def line(*coords,c=ink,width=1,fill='none'):
    return f'PL~{xy(coords)}~{c}~{width}~0~{fill}~{uid()}~0'
def text(x,y,s,size=9,c=navy,a='start',kind='L',tag='',show=1):
    return f'T~{kind}~{x}~{Y(y)}~0~{c}~Arial~{size}pt~~~~comment~{s}~{show}~{a}~{uid()}~0'+('~'+tag if tag else '')
def box(x,y,w,h,c=navy,width=1):
    return line(x,y,x+w,y,x+w,y+h,x,y+h,x,y,c=c,width=width)
frame=['LIB~0~-1160~package`NONE`Manufacturer Part`?`spicePre`.`~~0~frame_lib_1~~~0~294d1bab834ca37d~yes~yes~~~',
       text(10,10,'A',kind='N',tag='pinpart',show=0),text(10,10,'A',kind='P',tag='pinpart',show=0),
       box(0,0,W,H,navy,2),box(12,12,W-24,H-24,pale),
       line(12,90,W-12,90,c=navy,width=2),line(12,750,W-12,750,c=pale),
       line(12,1030,W-12,1030,c=navy,width=2),
       text(48,65,'Jiaying SDQ-1',27,navy,tag='frame_title'),
       text(425,62,'DUAL-TIMBRE ELECTRONIC KEYBOARD',16,teal),
       text(2590,62,'29 KEYS    /    6 V DC    /    MONO',15,navy,'end'),
       text(48,1080,'REFERENCE',12,teal),text(48,1113,'SDQ-1   /   Owner manual, schematic plate',12),
       text(675,1080,'RECONSTRUCTION NOTES',12,teal),
       text(675,1113,'2R1-28 in ohms, fitted to pitch.  * Estimated values.  Transistor symbols show function, not PCB pinout.',12),
       line(620,1030,620,1148,c=pale),line(2110,1030,2110,1148,c=pale),
       text(2150,1080,'SCHEMATIC     /     REV 1.0',13,teal),text(2150,1113,'SDQ-1      2026-12-15      1 / 1',13)]
for x,label in [(45,'01   TUNING'),(210,'02   VIBRATO'),(625,'03   OSCILLATOR'),(1110,'04   DIVIDER I'),(1530,'05   DIVIDER II'),(1900,'06   TIMBRE / LEVEL'),(2210,'07   OUTPUT'),(2450,'08   SUPPLY')]:
    frame.append(text(x,129,label,12,teal))
frame.extend([text(185,790,'09   KEY CONTACTS',13,teal),text(2590,790,'S29    HIGH PITCH     <--------     KEY ORDER     -------->     LOW PITCH    S1',11,navy,'end')])
S.append('#@$'.join(frame))
pins={}; routes=[]; values={}
def lib(ref,value,x,y,items,ports,lx,ly,align='start',size=8):
    assert ref not in values
    values[ref]=value
    pre=re.sub('^[0-9]+','',ref).rstrip('0123456789')
    id1=hashlib.sha256(ref.encode()).hexdigest()[:16]
    data=[f'LIB~{x}~{Y(y)}~package`NONE`spicePre`{pre}`spiceSymbolName`{value}`~~0~{uid()}~~~0~{id1}~yes~yes~~~',
          text(lx,ly+14,value,size,'#356088',align,'N','pinpart'),text(lx,ly,ref,size,navy,align,'P','pinpart')]
    for num,(name,u,v,orient,net) in enumerate(ports,1):
        assert (u,v) not in pins
        pins[u,v]=(ref,name,net)
        path={0:'h -5',180:'h 5',90:'v 5',270:'v -5'}[orient]
        v=Y(v)
        data.append(f'P~show~0~{num}~{u}~{v}~{orient}~{uid()}~0^^{u}~{v}^^M {u} {v} {path}~{ink}^^0~{u}~{v}~0~{name}~start~~~#0000FF^^0~{u}~{v}~0~{num}~end~~~#0000FF^^0~{u}~{v}^^0~M {u} {v} l 3 3')
    S.append('#@$'.join(standard(data+items,ref,value,uid)))
def wire(net,*coords):
    pts=list(zip(coords[::2],coords[1::2]))
    for a,b in zip(pts,pts[1:]):
        if a==b:continue
        assert a[0]==b[0] or a[1]==b[1],(net,a,b)
        routes.append((net,*sorted([a,b])))
def two(ref,val,x,y,a,b,typ='R',hor=False,left=False):
    def L(*v,**kw):
        pts=[]
        for u,w in zip(v[::2],v[1::2]):pts.extend((x+w,y+u) if hor else (x+u,y+w))
        return line(*pts,**kw)
    ends=[('1',x-20,y,180,a),('2',x+20,y,0,b)] if hor else [('1',x,y-20,90,a),('2',x,y+20,270,b)]
    gap={'C':3,'D':7,'B':5,'K':9}.get(typ,10)
    marks=[L(0,-15,0,-gap),L(0,gap,0,15)]
    if typ=='R':marks.append(L(-4,-10,4,-10,4,10,-4,10,-4,-10))
    if typ=='C':marks.extend([L(-10,i,10,i,width=2) for i in (-3,3)])
    if typ=='B':marks.extend([L(-12,-5,12,-5),L(-6,5,6,5,width=3),L(-15,-14,-9,-14),L(-12,-17,-12,-11)])
    if typ=='D':
        marks.extend([L(-8,-7,8,-7,0,7,-8,-7,fill=ink),L(-8,7,8,7,width=2)])
        ends=[('A',*ends[0][1:]),('K',*ends[1][1:])]
    if typ=='K':
        marks.extend([L(-2,i,0,i-2,2,i,0,i+2,-2,i) for i in (-9,9)])
        marks.append(L(0,9,-10,-8))
    if typ=='Y':marks.extend([L(-5,-10,5,-10,5,10,-5,10,-5,-10),L(5,-8,21,-20,21,20,5,8)])
    if hor:lx,ly,anchor=x,y-31 if typ=='C' else y-25,'middle'
    else:lx,ly,anchor=(x-13,y-2,'end') if left else (x+14,y-2,'start')
    if typ=='Y':lx=x+29
    lib(ref,val,x,y,marks,ends,lx,ly,anchor)
def pot(ref,val,x,y,a,b,w):
    lib(ref,val,x,y,[box(x-4,y-10,8,20,ink),line(x,y-15,x,y-10),line(x,y+10,x,y+15),
        line(x+15,y,x+4,y),line(x+4,y,x+10,y-3,x+10,y+3,x+4,y,fill=ink)],
        [('1',x,y-20,90,a),('2',x+20,y,0,w),('3',x,y+20,270,b)],x-12,y-2,'end')
def q(i,x,y,c,b,e='0',mirror=False,pnp=False):
    s=1 if mirror else -1
    z=-1 if pnp else 1
    marks=[line(x,y-15,x+10*s,y-6),line(x,y+15,x+10*s,y+6),
           line(x+10*s,y-11,x+10*s,y+11,width=2),line(x+10*s,y,x+15*s,y)]
    arrow=[(2,13),(4,7),(8,11),(2,13)] if not pnp else [(9,7),(3,8),(7,13),(9,7)]
    marks.append(line(*[v for u,t in arrow for v in (x+s*u,y+z*t)],fill=ink))
    lib('BG'+str(i),'PNP' if pnp else 'NPN',x,y,marks,
        [('C',x,y-z*20,90 if z==1 else 270,c),('B',x+s*20,y,0 if mirror else 180,b),('E',x,y+z*20,270 if z==1 else 90,e)],
        x-s*12,y-2,'end' if mirror else 'start')
def r(i,x,y,a,b,**kw):
    n=p['r'+str(i)]
    two('1R'+str(i),(f'{n/1000:g}k' if n>=1000 else str(n))+('*' if i==6 else ''),x,y,a,b,**kw)
def cap(i,x,y,a,b,hor=True,left=False):
    v=['','1u','2.2u','10n','4.7n','2.2u','4.7n*','510p','510p','1.5n*','500p*','510p','510p','100u'][i]
    two('1C'+str(i),v,x,y,a,b,'C',hor,left)

# Continuous rails, mechanical controls and diode reference
wire('reg',120,180,980,180)
r(10,1000,180,'reg','vcc',hor=True)
wire('vcc',1020,180,2490,180)
wire('0',230,700,2580,700)
pot('1RW1','10k',120,310,'reg','keys','reg')
wire('reg',120,180,120,290)
wire('reg',140,310,160,310,160,180)
wire('keys',120,330,120,830,2500,830)
for i in range(4):
    a='reg' if i==0 else 'd'+str(i)
    b='0' if i==3 else 'd'+str(i+1)
    y=270+i*110
    two('1D'+str(i+1),'2CP',565,y,a,b,'D')
    wire(a,565,180 if i==0 else y-90,565,y-20)
wire('0',565,620,565,700)
# Multivibrators and two divider cells
for k,x in enumerate([230,640,1130,1540]):
    z=x+280
    i=2*k+1
    ca,cb,ba,bb=[s+str(j) for s,j in [('c',i),('c',i+1),('b',i),('b',i+1)]]
    q(i,x,550,ca,ba,mirror=True)
    q(i+1,z,550,cb,bb)
    wire('0',x,570,x,700)
    wire('0',z,570,z,700)
    base=1 if k==0 else 5 if k==1 else 11+(k-2)*5
    feed='reg' if k<2 else 'feed'+str(k-1)
    rail=180 if k<2 else 270
    if k>=2:
        r(base+4,x+140,225,'vcc',feed)
        wire('vcc',x+140,180,x+140,205)
        wire(feed,x+140,245,x+140,270)
        wire(feed,x,270,z,270)
    r(base,x,315,feed,ca)
    wire(feed,x,rail,x,295)
    wire(ca,x,335,x,530)
    r(base+(2 if k==0 else 3),z,315,'vr' if k==1 else feed,cb,left=k in (0,2))
    wire('vr' if k==1 else feed,z,240 if k==1 else rail,z,295)
    wire(cb,z,335,z,530)
    ci=[1,3,7,11][k]
    cap(ci,x+60,420,ca,bb)
    cap(ci+1,z-60,420,ba,cb)
    wire(ca,x,420,x+40,420)
    wire(cb,z-40,420,z,420)
    wire(bb,x+80,420,x+110,420,x+110,490,z-55,490,z-55,550,z-20,550)
    wire(ba,z-80,420,z-110,420,z-110,460,x+55,460,x+55,550,x+20,550)
    if k<2:
        r(base+1,x+110,315,feed if k==0 else 'tap0',bb,left=True)
        wire(bb,x+110,335,x+110,420)
        wire('reg' if k==0 else 'tap0',x+110,180 if k==0 else 150,x+110,295)
        r(4 if k==0 else 7,z-110,315,'vr' if k==0 else 'trim',ba)
        wire(ba,z-110,335,z-110,420)
    else:
        r(base+1,x+60,370,ca,bb,hor=True)
        r(base+2,z-60,370,ba,cb,hor=True)
        wire(ca,x,370,x+40,370)
        wire(cb,z-40,370,z,370)
        wire(bb,x+80,370,x+110,370,x+110,420)
        wire(ba,z-80,370,z-110,370,z-110,420)
r(9,920,210,'reg','vr')
cap(5,875,210,'reg','vr',False,True)
for x in [875,920]:
    wire('reg',x,180,x,190)
    wire('vr',x,230,x,240)
wire('vr',400,295,400,255,875,255,875,240,920,240)
pot('1RW2','15k',810,215,'reg','trim','reg')
wire('reg',810,180,810,195)
wire('reg',830,215,835,215,835,180)
wire('trim',810,235,810,295)
wire('tap0',750,150,40,150,40,955,120,955)
cap(6,1020,350,'c4','feed1')
wire('c4',920,350,1000,350)
wire('feed1',1040,350,1080,350,1080,270,1130,270)
cap(9,1475,340,'c6','feed2')
wire('c6',1410,340,1455,340)
wire('feed2',1495,340,1510,340,1510,270,1540,270)
cap(10,1500,470,'feed2','0',False,True)
wire('feed2',1510,340,1510,395,1500,395,1500,450)
wire('0',1500,490,1500,700)
# Pitch ladder
for i in range(29):
    x=120+i*85
    a='tap'+str(i)
    two(f'S{29-i}','NO',x,880,'keys',a,'K')
    wire('keys',x,830,x,860)
    wire(a,x,900,x,955)
    if i:
        two('2R'+str(i),str(p['ladder'][i-1]),x-45,955,'tap'+str(i-1),a,hor=True)
        wire('tap'+str(i-1),x-85,955,x-65,955)
        wire(a,x-25,955,x,955)
# Audio selector, level, driver and output
def contact(x,y):
    return line(x-3,y,x,y-3,x+3,y,x,y+3,x-3,y)
lib('K1','TONE',1910,510,[line(1885,480,1900,480),line(1885,540,1900,540),
    line(1900,480,1930,510,1935,510),contact(1900,480),contact(1900,540),contact(1930,510)],
    [('a',1880,540,180,'c5'),('b',1940,510,0,'k1'),('c',1880,480,180,'c8')],1910,450,'middle')
wire('c8',1820,480,1880,480)
wire('c5',1130,440,1090,440,1090,650,1860,650,1860,540,1880,540)
r(21,1980,510,'k1','top',hor=True)
wire('k1',1940,510,1960,510)
wire('top',2000,510,2030,510,2030,550)
pot('W1','10k',2030,570,'top','0','w')
wire('0',2030,590,2030,700)
r(22,2090,570,'w','b9',hor=True)
wire('w',2050,570,2070,570)
wire('b9',2110,570,2140,570)
q(9,2160,570,'drive','b9')
wire('0',2160,590,2160,700)
wire('drive',2160,550,2160,255,2200,255)
r(23,2220,255,'drive','speaker',hor=True)
wire('drive',2160,380,2260,380)
wire('drive',2210,380,2210,580,2260,580)
q(10,2280,380,'vcc','drive','out')
q(11,2280,580,'0','drive','out',pnp=True)
wire('vcc',2280,180,2280,360)
wire('0',2280,600,2280,700)
wire('out',2280,400,2280,560)
cap(13,2340,480,'out','speaker')
wire('out',2280,480,2320,480)
wire('speaker',2360,480,2400,480,2400,255,2240,255)
two('Y','8R',2400,220,'vcc','speaker','Y')
wire('vcc',2400,180,2400,200)
wire('speaker',2400,240,2400,255)
# Switched jack, battery and external return
two('K2','POWER',2490,270,'vcc','jack','K')
wire('vcc',2490,180,2490,250)
wire('jack',2490,290,2490,380)
lib('J','DC IN',2490,410,[line(2490,385,2490,410,2515,410),line(2490,435,2490,426,2508,410),
    line(2510,425,2530,425,2530,410,2535,410),contact(2508,410),contact(2490,426)],
    [('TIP',2490,380,90,'jack'),('NC',2490,440,270,'battery'),('SLEEVE',2540,410,0,'0')],2475,408,'end')
wire('0',2540,410,2580,410,2580,700)
wire('battery',2490,440,2490,540)
two('BT1','6V',2490,560,'battery','0','B')
wire('0',2490,580,2490,700)
for x,y,s in [(185,170,'REG'),(1060,170,'+6V'),(2320,170,'+6V'),(240,724,'0V'),(2530,724,'0V'),(1170,642,'BG5'),(1830,470,'BG8'),(2045,535,'VOL'),(130,819,'KEY BUS'),(430,247,'BIAS')]:
    S.append(text(x,y,s,9,teal))

# Split all tees. Crossings without an endpoint deliberately remain disconnected.
points={**{a:net for net,a,b in routes},**{b:net for net,a,b in routes},**{k:v[2] for k,v in pins.items()}}
adj=collections.defaultdict(set)
for net,a,b in routes:
    chain=sorted(t for t in points if all(u<=v<=w for u,v,w in zip(a,t,b)))
    for t in chain:assert points[t]==net,(a,b,t,net,points[t])
    for u,v in zip(chain,chain[1:]):
        assert v not in adj[u],(net,u,v)
        adj[u].add(v);adj[v].add(u)
        S.append(f'W~{pt(*u)} {pt(*v)}~#087448~1~0~none~{uid()}~0')
for t,net in points.items():
    degree=len(adj[t])+(t in pins)
    assert degree>=2,(t,net,degree)
    if degree>2:S.append(f'J~{t[0]}~{Y(t[1])}~2.5~#087448~{uid()}~0')
groups={}
for t,net in points.items():
    if net in groups:assert t in groups[net],(net,t)
    else:
        seen=set();stack=[t]
        while stack:
            node=stack.pop()
            if node not in seen:
                seen.add(node)
                stack.extend(adj[node])
        groups[net]=seen
assert len(groups)==len(set(v[2] for v in pins.values()))
manifest={f'{x},{Y(y)}':v for (x,y),v in pins.items()}
for file,content in [('Jiaying-SDQ-1.json',project),('terminals.json',manifest)]:
    (root/file).write_text(json.dumps(content,ensure_ascii=False,indent=2),encoding='utf8')
print(len(values),'parts',len(pins),'pins',len(groups),'nets',collections.Counter(s.split('~')[0] for s in S))




