"""Reuse symbols placed in LCEDA. Rotate/reflect pins and graphics together."""
import json, re
from pathlib import Path
root=Path(__file__).parent
templates=json.loads((root/'library.json').read_text(encoding='utf8'))
old=json.loads((root/'original.json').read_text(encoding='utf8'))['schematics'][0]['dataStr']['shape']

def standard(records,ref,value,uid):
    raw=records[0].split('~')
    x,y=map(int,raw[1:3])
    rot=flipx=flipy=False
    if re.fullmatch(r'[12]R\d+',ref) or ref.startswith('1C'):
        src=templates[int(ref.startswith('1C'))]
        rot=records[3].split('~')[6]=='90'
    elif ref.startswith('1RW'):
        src=templates[2].replace('Value(Ω)`10K','Value(Ω)`'+value)
        rot=True
    elif ref.startswith('BG'):
        i=int(ref[2:])
        src=old[5 if i==11 else 4 if i==10 else 6]
        flipx=i in (1,3,5,7)
        flipy=i==11
    else:return records
    head,*items=src.split('#@$')
    h=head.split('~')
    X,Y=map(int,h[1:3])
    h[1:3]=raw[1:3]
    h[4]='270' if rot else '180' if flipx or flipy else ''
    h[6]=raw[6];h[10]=raw[10]
    def delta(u,v):
        if rot:return -v,u
        return -u if flipx else u,-v if flipy else v
    def xy(u,v):
        a,b=delta(int(u)-X,int(v)-Y)
        return [str(x+a),str(y+b)]
    def path(s):
        a=s.split()
        if a[0]=='M':
            a[1:3]=xy(*a[1:3])
            if a[3] in ('h','v'):
                dx,dy=delta(int(a[4]),0) if a[3]=='h' else delta(0,int(a[4]))
                a[3:]=['h',str(dx)] if dx else ['v',str(dy)]
            else:
                for j in [4,7]:a[j:j+2]=xy(*a[j:j+2])
        else:
            for j in range(0,len(a),2):a[j:j+2]=xy(*a[j:j+2])
        return ' '.join(a)
    result=['~'.join(h)]+records[1:3]
    if ref.startswith('BG'):
        result[1]=result[1].replace('~'+value+'~','~'+('S9012G' if flipy else 'S9013G' if ref=='BG10' else 'S9014G')+'~')
    for s in items:
        if s.startswith('T~'):continue
        s=re.sub('gge[0-9]+',lambda m:uid(),s)
        t=s.split('~')
        if t[0]=='P':
            groups=[g.split('~') for g in s.split('^^')]
            for index,pos in [(0,4),(1,0),(3,1),(4,1),(5,1)]:
                g=groups[index]
                g[pos:pos+2]=xy(*g[pos:pos+2])
            for index in [2,6]:
                g=groups[index];g[index==6]=path(g[index==6])
            g=groups[0]
            angle=int(g[6])
            g[6]=str(((angle-90) if rot else (180-angle) if flipx else -angle if flipy else angle)%360)
            result.append('^^'.join('~'.join(g) for g in groups))
            continue
        if t[0]=='R':
            u,v=map(int,t[1:3]);w,b=map(int,t[5:7])
            corners=[xy(u,v),xy(u+w,v+b)]
            t[1:3]=[str(min(map(int,axis))) for axis in zip(*corners)]
            if rot:t[5:7]=t[6],t[5]
        elif t[0] in ['PG','PL']:t[1]=path(t[1])
        else:raise ValueError(t)
        result.append('~'.join(t))
    return result
