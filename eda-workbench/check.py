"""Read Standard pins, wires and flag anchors back from disk. Compare against normalized input manifests."""
from pathlib import Path
import json,re,sys,collections,math
root=Path(__file__).resolve().parents[1]
def load(p):return json.loads(p.read_text(encoding='utf-8-sig'))
def check(ok,*detail):
    if not ok:raise ValueError(detail)
def xy(a,b):return (int(a),int(b))
def audit(folder,source=None):
    path=root/folder/'eda'
    data=load(path/'modules.json')
    catalog=load(path/'catalog.json') if folder=='JDQ33' and (path/'catalog.json').exists() else {}
    refmap={p['ref']:p for a in data['modules'].values() for p in a}
    doc=load(Path(source) if source else path/(data['title'].replace(' ','-')+'.json'))
    check(doc['title']==data['title'],doc['title'])
    refs=set();actual=collections.defaultdict(list);stats=[];flags=collections.Counter()
    for index,page in enumerate(doc['schematics'],1):
        title=page['title']
        mapped=folder=='JDQ33' and index<=2 and (not source or not str(source).endswith('legacy-candidate.json'))
        check(title.startswith(f'{index:02d} '),title)
        shape=page['dataStr']['shape']
        pts=collections.defaultdict(list);segments=[];dots=set();port={};ids=set();links={};total=0;frame=0
        def find(p):
            links.setdefault(p,p)
            if links[p]!=p:links[p]=find(links[p])
            return links[p]
        for item in shape:
            f=item.split('~');kind=f[0]
            for group in item.split('#@$'):
                h=group.split('^^')[0].split('~')
                g={'LIB':6,'W':6,'T':15,'J':5,'P':7,'F':5,'PL':6,'R':11,'PG':6,'PT':6}.get(h[0])
                if g is not None:
                    check(h[g] and h[g] not in ids,title,'id',h[g]);ids.add(h[g])
            if kind=='LIB':
                if 'frame_title' in item:
                    frame+=1;check('R~0~-806~~~1149~806~' in item and '~'+title+'~' in item,title,'frame');continue
                sub=item.split('#@$')[1:]
                def text(k):
                    v,=[s.split('~')[12] for s in sub if s.startswith('T~'+k+'~')]
                    return v
                ref=text('P')
                check(ref in refmap and ref not in refs,title,ref)
                if mapped:
                    link=catalog[ref]; kv=f[3].split('`'); props=dict(zip(kv[::2],kv[1::2]))
                    check(link['label']==text('N') and link['original']==refmap[ref]['value'],ref,'value')
                    check(props.get('Supplier Part')==link['code'] and props.get('Manufacturer Part')==link['model'],ref,'part')
                    check(props['package']==link['package'] and f[7]==link['footprint'] and f[8]==link['symbol'],ref,'UUID')
                else:check(text('N')==refmap[ref]['value'],title,ref)
                refs.add(ref);total+=1
                parts=[s for s in sub if s.startswith('P~')]
                expected=refmap[ref]
                check(len(parts)==len(expected['nets']),ref,'pins')
                for pin in parts:
                    a=pin.split('^^');p=a[0].split('~');pos=xy(*p[4:6])
                    check(pos==xy(*a[1].split('~')) and not pts[pos],title,ref,pos)
                    label=a[3].split('~')[4];number=int(p[3])
                    if mapped:
                        old,=[int(prev) for n,k,prev in link['pins'] if n==str(number) and k==label]
                        if expected['kind']=='D':slot={'K':1,'C':1,'A':0}[label]
                        elif expected['kind']=='Q':slot={'C':0,'B':1,'E':2}[label]
                        else:slot=number-1
                        number=old
                    else:slot={'C':0,'B':1,'E':2,'A':0,'K':1}.get(label,number-1)
                    if folder=='KDD3786' and ref.startswith('SK'):slot=1-slot
                    pts[pos].append((ref,number,expected['nets'][slot]))
            elif kind=='W':
                x,y,u,v=map(int,f[1].split());check((x==u)!=(y==v),item)
                segments.append(((x,y),(u,v)));pts[x,y];pts[u,v]
            elif kind=='J':
                a=xy(*f[1:3]);check(a not in dots,title,'duplicate junction');dots.add(a)
            elif kind=='F':
                a=xy(*f[2:4]);value=item.split('^^')[2].split('~')[0]
                check(a not in port and a==xy(*item.split('^^')[1].split('~')),item)
                port[a]=value;flags[value]+=1;pts[a]
            else:check(kind=='T',kind)
        check(frame==1,title,frame)
        degree={k:len(v)+(k in port) for k,v in pts.items()}
        edges=set()
        for p,q in segments:
            chain=sorted(z for z in pts if all(min(a,b)<=c<=max(a,b) for a,b,c in zip(p,q,z)))
            for a,b in zip(chain,chain[1:]):
                check((a,b) not in edges,title,a,b);edges.add((a,b))
                degree[a]+=1;degree[b]+=1;links[find(a)]=find(b)
        check(dots=={p for p,n in degree.items() if n>2},title,'junctions')
        anchors=collections.defaultdict(set)
        for a,k in port.items():anchors[find(a)].add(k)
        for pos,ts in pts.items():
            if ts and find(pos) not in anchors:
                direct=ts[0][2]
                check(direct not in actual and direct not in flags,title,'unlabelled detached network',direct)
                anchors[find(pos)].add(direct)
        for pos,ts in pts.items():
            check(degree[pos]>=2 and 10<pos[0]<1139 and -796<pos[1]<-90 and all(i%5==0 for i in pos),title,pos)
            names=anchors[find(pos)]
            check(len(names)==1,title,pos,names)
            for ref,num,net in ts:
                check(net in names,title,ref,num,net,names)
                actual[net].append(f'{ref}.{num}')
        stats.append(dict(page=title,parts=total,wires=len(segments),ports=len(port),junctions=len(dots)))
    check(set(refmap)==refs,folder,'missing',set(refmap)-refs)
    check(set(flags)<=set(actual),folder,'unconnected port')
    candidate=bool(source and Path(source).name in ('candidate.json','legacy-candidate.json'))
    report=dict(title=data['title'],source='mixed' if candidate else 'editor' if source else 'local',pages=stats,parts=len(refs),pins=sum(map(len,actual.values())),nets=len(actual),singletons=[k for k,v in actual.items() if len(v)==1],connections=actual)
    print(folder,len(stats),len(refs),report['pins'],len(actual),report['singletons'])
    if candidate:return report
    (path/('editor-audit.json' if source else 'audit.json')).write_text(json.dumps(report,indent=2),encoding='utf8')
if __name__=='__main__':
    if len(sys.argv)>1:audit(*sys.argv[1:])
    else:
        for folder in ('JDQ33','JDQ49','JDQ49A','KDD3786'):audit(folder)
