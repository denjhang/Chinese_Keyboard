"""Cross-check unmodified LCEDA JSON, merged PDF and Protel downloads, then bundle."""
import re,sys,json,csv,zipfile,hashlib
from collections import defaultdict
from pathlib import Path
from pypdf import PdfReader
root=Path(__file__).resolve().parents[1]
dest=root/'output/pdf/LCEDA-Native'
names={'Jiaying SDQ-1':6,'Jiaying JDQ-33':16,'Jiaying JDQ-49':10,'Jiaying JDQ-49A':12,'Jinjiao KDD3786':12}
def schematic(d):
    parent={}
    def find(pt):
        parent.setdefault(pt,pt)
        while pt!=parent[pt]:
            parent[pt]=parent[parent[pt]]
            pt=parent[pt]
        return pt
    def join(a,b):parent[find(a)]=find(b)
    parts=set()
    pinmap={}
    ports=set()
    for n,page in enumerate(d['schematics']):
        def pos(x,y):return (n,float(x),float(y))
        shapes=page['dataStr']['shape']
        assert sum('~frame_title' in r for r in shapes)==1
        for s in shapes:
            if s.startswith('W~'):
                coords=s.split('~')[1].split()
                nodes=[pos(x,y) for x,y in zip(coords[::2],coords[1::2])]
                for v in nodes[1:]:join(nodes[0],v)
            if s.startswith('F~'):
                f=s.split('^^')
                xy=pos(*f[1].split('~')[:2])
                label=f[2].split('~')[0]
                ports.add(label)
                join(xy,label)
            if s.startswith('LIB~') and '~frame_title' not in s:
                fields=s.split('#@$')
                ref,=[r.split('~')[12] for r in fields if r.startswith('T~P~')]
                assert ref not in parts,ref
                parts.add(ref)
                for r in fields:
                    if r.startswith('P~'):
                        h=r.split('^^')[0].split('~')
                        pad=ref+'-'+h[3]
                        assert pad not in pinmap,pad
                        pinmap[pad]=pos(h[4],h[5])
    groups=defaultdict(set)
    for pad,xy in pinmap.items():groups[find(xy)].add(pad)
    return parts,{tuple(sorted(g)) for g in groups.values()},{name:tuple(sorted(groups[find(name)])) for name in ports}
def protel(f):
    raw=f.read_text(encoding='utf-8-sig')
    components=re.findall(r'^\[\n(.*?)^\]',raw,re.M|re.S)
    nets=re.findall(r'^\(\n(.*?)^\)',raw,re.M|re.S)
    refs=[r.splitlines()[0].strip() for r in components]
    data=[[v.strip() for v in r.splitlines() if v.strip()] for r in nets]
    assert len(refs)==len(set(refs)) and len(nets)==len(set(r[0] for r in data))
    return set(refs),{r[0]:tuple(sorted(r[1:])) for r in data}
def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()

def check_downloads(folder,date,latest=False):
    manifest=[]
    paths=[]
    candidates={}
    for x in folder.glob('*_'+date+'*.net'):
        if not re.fullmatch(r'\d\d-.+_'+re.escape(date)+r'(?: \(\d+\))?\.net',x.name):
            continue
        candidates[x]=protel(x)
    for name,count in names.items():
        stem=name.replace(' ','-')
        filename=stem+'_'+date
        src=folder/('SCH_'+filename+'.json')
        pdf=folder/('Schematic_'+filename+'.pdf')
        if latest:
            def newest(file):
                versions=[x for x in folder.glob(file.stem+'*'+file.suffix)
                          if re.fullmatch(re.escape(file.stem)+r'(?: \(\d+\))?'+re.escape(file.suffix),x.name)]
                return max(versions,key=lambda x:x.stat().st_mtime_ns)
            src,pdf=newest(src),newest(pdf)
        doc=json.loads(src.read_bytes())
        assert doc['title']==name and str(doc['docType'])=='5'
        pages=doc['schematics']
        titles=[p['title'] for p in pages]
        assert len(pages)==len({p['dataStr']['head']['uuid'] for p in pages})==count
        reader=PdfReader(pdf)
        assert len(reader.pages)==count
        for i,(title,page) in enumerate(zip(titles,reader.pages),1):
            assert title.startswith(f'{i:02} ') and page.get_contents().get_data()
            frame,=[r.split('~')[12] for item in pages[i-1]['dataStr']['shape'] for r in item.split("#@$") if r.endswith('~frame_title')]
            assert frame==(name if name=='Jiaying SDQ-1' and i==1 else title)
            text=re.sub(r'\s','',page.extract_text()).upper()
            assert re.sub(r'\s','',frame).upper() in text,(name,i,title)
            if name=='Jiaying SDQ-1' and i==1:assert '01POWERSUPPLYANDREFERENCE' in text
        refs,groups,labels=schematic(doc)
        hits=[f for f,(r,n) in candidates.items() if r==refs and set(n.values())==groups
              and all(n.get(k)==pads for k,pads in labels.items())]
        assert hits,(name,'no matching Protel netlist')
        # Equivalent downloads can have different ordering or a different active sheet.
        net=min(hits,key=lambda x:abs(x.stat().st_mtime_ns-src.stat().st_mtime_ns))
        nn=candidates[net][1]
        assert len(nn)==len(set(nn.values()))
        for k,pads in labels.items():
            assert nn[k]==pads,(name,k)
        missing=sorted(g[0] for g in groups if len(g)==1)
        assert len(missing)==(7 if name=='Jinjiao KDD3786' else 0),missing
        print(name,count,len(refs),len(nn),sum(map(len,nn.values())),missing)
        for f in [src,pdf,net]:
            target=dest/stem/(stem+f.suffix)
            paths.append((f,target))
            manifest.append([name,count,len(refs),len(nn),' '.join(missing),target.relative_to(dest).as_posix(),f.name,sha(f)])
    return manifest,paths
def package(folder,date):
    manifest,paths=check_downloads(folder,date)
    files=[]
    for src,target in paths:
        target.parent.mkdir(parents=True,exist_ok=True)
        if target.exists() and sha(src)!=sha(target): raise FileExistsError(target)
        target.write_bytes(src.read_bytes())
        assert sha(src)==sha(target)
        files.append(target)
    index=dest/'Manifest.csv'
    with index.open('w',encoding='utf-8-sig',newline='') as handle:
        writer=csv.writer(handle)
        writer.writerow(['工程','页数','元件数','网络数','单端引脚','归档文件','原下载文件','SHA-256'])
        writer.writerows(manifest)
    files.append(index)
    log=dest/'README.md'
    log.write_text(f"""# Chinese Keyboard · 嘉立创 EDA 标准版原生导出

{date} 从标准版编辑器按工程导出，五套共 56 页。每个目录包含完整原理图 JSON、编辑器本地引擎生成的合并 PDF 和 Protel/Altium 格式网表。三种文件只按型号改名，内容与原始下载逐字节一致。原名、文件校验值和单端引脚见 Manifest.csv。

## 查阅和核验

* 在标准版中打开工程 JSON 查看全部子页。PDF 保留原生图框及标题栏，SDQ-1 第一页沿用原工程标题，六页的原图框均标为 1/1，PDF 实际包含六页。页序以工程页签为准。
* 网表下载名取自当前子页。已把各元件和物理脚号按网络分组，和 JSON 中的导线、引脚及同名网络端口逐网比对。KDD3786 的 7 个单端网络为未用芯片输出。
* 核验覆盖导出一致性。网表用于电气连接检查，未包含完整 SPICE 元件模型。JSON 内保留在线文档标识，PDF 保留图框署名，请按本地资料保管。
""",encoding='utf-8')
    files.append(log)
    output=dest.parent/'Chinese-Keyboard-LCEDA-Native.zip'
    with zipfile.ZipFile(output,'w',compression=zipfile.ZIP_DEFLATED) as z:
        for f in files:z.write(f,f.relative_to(dest).as_posix())
    with zipfile.ZipFile(output) as z:
        assert len(z.namelist())==17 and z.testzip() is None
        for f in files:assert z.read(f.relative_to(dest).as_posix())==f.read_bytes()
    print(output,output.stat().st_size)
if __name__=='__main__':
    if len(sys.argv)==4 and sys.argv[3]=='--check-latest':
        manifest,_=check_downloads(Path(sys.argv[1]),sys.argv[2],latest=True)
        for row in manifest:print(row[0],row[-2])
    elif len(sys.argv)==3:
        package(Path(sys.argv[1]),sys.argv[2])
    else:
        raise SystemExit('native_export.py DOWNLOAD_DIRECTORY YYYY-MM-DD [--check-latest]')
