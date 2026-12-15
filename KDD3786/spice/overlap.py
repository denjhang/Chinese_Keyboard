"""Independent physical switches on the uncollapsed 37-resistor ladder."""
from full import generate,root
import json
import sys
tail='--tail' in sys.argv
stem='release-tail' if tail else 'overlap'
events=[[1,[21]],[41,[21,9]],[81,[21,9,32]],[121,[21,32]],[161,[32]],[201,[]]]
cfg=dict(key=0,tone=0,style=5,mode=1,ms=221,step=4,knobs=[70,70,75,100,85])
nodes='CLK1 V9 KEY K9 K21 K32 LSP RSP'.split()
if tail:
    cfg['ms']=260
    nodes='CLK1 V9 F8 F4 F2 F1 VIB CLK3 ME MO LINPUT RINPUT LSP RSP'.split()
signals=' '.join('v('+n.lower()+')' for n in nodes)
lines=[]
for line in generate(**cfg).splitlines():
    if line.startswith('Vpress '):
        for key in sorted(set(k for _,keys in events for k in keys)):
            points=['0 0']
            on=0
            for t,keys in events:
                value=int(key in keys)
                if value!=on:
                    points.append(f'{t*1000}u {on} {t*1000+1}u {value}')
                    on=value
            lines.append(f'Vpress{key} press{key} 0 PWL({" ".join(points)})')
        continue
    if line.startswith(('SK9 ','SK21 ','SK32 ')):
        fields=line.split()
        fields[3]='press'+fields[0][2:]
        line=' '.join(fields)
    if line.startswith('tran '):lines.append('save '+signals)
    if line.startswith('linearize '):line='linearize '+signals
    if line.startswith('wrdata '):line='wrdata '+stem+'.dat '+signals
    lines.append(line)
(root/(stem+'.cir')).write_text('\n'.join(lines)+'\n',encoding='ascii')
(root/(stem+'.json')).write_text(json.dumps(dict(**cfg,nodes=nodes,events=events),indent=2))
