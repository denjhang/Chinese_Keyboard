"""Free-running K3 in the two eight-count settings, with different shunts."""
from full import generate,root
import json
nodes='V9 CLK3 RESET S1 S2 S6 S3 P0 P1 P2 P3 TRIG DOWN BEATP CYM DRUM CHG CHORD'.split()
for style in [0,1]:
    stem='trigger-'+str(style)
    opts=dict(key=0,mode=style,style=style,ms=700,step=8,knobs=[70,70,100,100,85])
    signals=' '.join('v('+n.lower()+')' for n in nodes)
    lines=[]
    for line in generate(**opts).splitlines():
        if line.startswith('tran '):
            lines.append('save '+signals)
            line='tran 20u 700m 0 8u'
        if line.startswith('linearize '):line='linearize '+signals
        if line.startswith('wrdata '):line='wrdata '+stem+'.dat '+signals
        lines.append(line)
    (root/(stem+'.cir')).write_text('\n'.join(lines)+'\n',encoding='ascii')
    (root/(stem+'.json')).write_text(json.dumps(dict(nodes=nodes,**opts),indent=2))
