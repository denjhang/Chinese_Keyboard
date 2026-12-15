"""500 ms self-clocked checks, separate explicit divider components."""
from full import root,generate
import json,sys
board=json.loads((root.parent/'KDD3786.json').read_text(encoding='utf8'))
parts=board['parts']
for r in board['feedback2A']['branches']:
    parts[r['id']]=dict(nets=r['nets'],params=dict(ohm=r['ohm']))
for i,r in enumerate(board['feedback2A']['candidate']['ohms'],1):
    parts[f'RK{i}']['params']['ohm']=r
spec=json.loads((root.parent/'analysis/organ-mix.json').read_text())['mix_photo']
o=spec['opt']
parts['C91']['params']['F']=spec['C91_F']
tag=sys.argv[1] if len(sys.argv)>1 else 'reference'
if tag.startswith('amp-'):
    for ref in board['ampOmissions'][tag[4:]]:
        del parts[ref]
elif tag!='reference':
    cases=json.loads((root.parent/'analysis/gate-sweep.json').read_text())['results']
    case=next(x for x in cases if x['tag']==tag)
    parts[case['id']]['params'][case['param']]=case['value']
deck=generate(key=21,tone=o['tone'],mode=o['mode'],style=o['style'],ms=500,step=4,
              knobs=tuple(o['W'+str(i)] for i in range(1,6)),parts=parts)
name='gate-'+tag
nodes=' '.join('v('+n+')' for n in 'vib me mg mo pluck linput v9 lsp rsp'.split())
lines=[]
for s in deck.splitlines():
    if s.startswith('linearize '):s='linearize '+nodes
    if s.startswith('wrdata '):s=f'wrdata {name}.dat '+nodes
    if s.startswith('tran '):s='tran 10u 500m 0 4u'
    if tag.startswith('amp-') and s.startswith('wrdata '):s=s.replace('gate-amp-','amp-')
    lines.append(s)
(root/(name+'.cir')).write_text('\n'.join(lines)+'\n',encoding='ascii')
