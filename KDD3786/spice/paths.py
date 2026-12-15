"""Generate long free-running references for the nine Organ interventions."""
from full import root,generate
import json,copy
def read(path):return json.loads((root.parent/path).read_text(encoding='utf8'))
board=read('KDD3786.json')
meta=read('analysis/paths-factorial.json')
audit=read('analysis/contact-audit.json')
ms=audit['duration_ms']
assert meta['frames']==ms*48
points=[]
for t,k in audit['events']:
    assert k in (0,21)
    points.extend([f'{t}m {int(not k)}',f'{t+.001:.3f}m {int(bool(k))}'])
assert audit['events'][0]==[0,21]
nodes='VIB CLK3 V9 V8 LSP RSP LOUT LINPUT MO LHI LLO LIN LE CLK1'.split()
vec=' '.join(f'v({n})' for n in nodes)
for row in meta['rows']:
    tag=row['tag']
    o=row['options']
    assert o['feedback2A'] and o['candidate2A'] and o['rate']==48000
    p=copy.deepcopy(board['parts'])
    for r in board['feedback2A']['branches']:
        p[r['id']]=dict(nets=r['nets'],params=dict(ohm=r['ohm']))
    for i,r in enumerate(board['feedback2A']['candidate']['ohms'],1):
        p[f'RK{i}']['params']['ohm']=r
    for k,v in row['changes'].items():p[k]['params'].update(v)
    deck=generate(key=21,tone=o['tone'],mode=o['mode'],style=o['style'],ms=ms,step=4,knobs=tuple(o['W'+str(i)] for i in range(1,6)),parts=p)
    lines=[]
    for line in deck.splitlines():
        if line.startswith('Vpress '):line='Vpress press 0 PWL('+' '.join(points)+')'
        if line.startswith('.options '):line+=' interp'
        if line=='op':lines.append('save '+vec+' v(vs) v(rout)')
        if line.startswith('tran '):line=f'tran 20.8333333333333u {ms}m 0 4u'
        if line.startswith('linearize '):continue
        if line.startswith('wrdata '):line=f'wrdata paths-{tag}.dat '+vec
        lines.append(line)
    (root/f'paths-{tag}.cir').write_text('\n'.join(lines)+'\n',encoding='ascii')

