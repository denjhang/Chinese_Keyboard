"""Generate individual mechanical contact drives from the CAD contact tables."""
from full import root,generate
import json
p=json.loads((root.parent/'KDD3786.json').read_text(encoding='utf8'))['parts']
cfg=dict(key=21,mode=1,style=3,tone=0,ms=360,step=4,knobs=[70,70,100,100,85])
actions=[[40,'tone',1],[70,'mode',0],[90,'tone',2],[130,'style',5],[150,'tone',3],
         [200,'tone',4],[235,'mode',1],[250,'tone',5],[280,'style',3],[300,'tone',0]]
nodes='V9 CLK1 CLK3 RESET S0 S1 S2 S3 TRIG ME MIXAC LSP RSP'.split()
signals=' '.join('v('+n.lower()+')' for n in nodes)
changes={}
for ref,name in [('K2','mode'),('K3','style'),('K4','tone')]:
    d=p[ref]['params']
    for x,y,positions in p[ref]['contacts']:
        ident=f'{ref}_{x}_{y}'
        on=int(cfg[name] in positions)
        drive=['0',str(on)]
        for t,k,pos in actions:
            new=int(pos in positions)
            if k!=name or new==on:continue
            drive.extend([str(t*1000)+'u',str(on),str(t*1000+1)+'u',str(new)])
            on=new
        if len(drive)>2:changes['R'+ident]=(ident,d,drive)
lines=[]
for line in generate(parts=p,**cfg).splitlines():
    fields=line.split()
    if fields and fields[0] in changes:
        ident,d,drive=changes.pop(fields[0])
        lines.extend([f'V{ident} ctl{ident} 0 PWL({" ".join(drive)})',
                      f'S{ident} {fields[1]} {fields[2]} ctl{ident} 0 m{ident}',
                      f'.model m{ident} sw(ron={d["Ron"]} roff={d["Roff"]} vt=.5 vh=.01)'])
        continue
    if line.startswith('tran '):
        lines.append('save '+signals)
        line=f'tran 5u {cfg["ms"]}m 0 {cfg["step"]}u'
    if line.startswith('linearize '):line='linearize '+signals
    if line.startswith('wrdata '):line='wrdata control-switch.dat '+signals
    lines.append(line)
assert not changes
(root/'control-switch.cir').write_text('\n'.join(lines)+'\n',encoding='ascii')
(root/'control-switch.json').write_text(json.dumps(dict(**cfg,nodes=nodes,actions=actions),indent=2))
