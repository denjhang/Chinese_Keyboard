"""Terminal currents include junction displacement current. Positive into device."""
from full import generate,root
import json,sys
cad=json.loads((root.parent/'KDD3786.json').read_text(encoding='utf8'))
p=cad['parts']
alt='--supply-b' in sys.argv
stem='bjt-supply' if alt else 'bjt-probes'
if alt:
    for pin,net in cad['supplyB']['pins'].items():
        ref,index=pin.split('.')
        assert p[ref]['nets'][int(index)-1]=='V8'
        p[ref]['nets'][int(index)-1]=net
options=dict(key=21,tone=0,mode=1,style=5,ms=160,step=4,knobs=[70,70,75,100,85])
signals=[];currents=[]
for ref in ['Q91','Q92']:
    for pin,node in zip('cbe',p[ref]['nets']):
        currents.append(f'@{ref.lower()}[i{pin}]')
        signals.extend([f'v({node})' if node!='G' else 'ground_ref',currents[-1]])
signals.extend(['left_diff','right_diff'])
lines=[]
for line in generate(parts=p,**options).splitlines():
    if line.startswith('tran '):lines.append('save all '+' '.join(currents))
    if line.startswith('linearize '):
        lines.extend(['let ground_ref = 0*v(v9)','let left_diff = v(v9)-v(lsp)','let right_diff = v(v9)-v(rsp)'])
    if line.startswith('linearize '):line='linearize '+' '.join(signals)
    if line.startswith('wrdata '):line='wrdata '+stem+'.dat '+' '.join(signals)
    lines.append(line)
(root/(stem+'.cir')).write_text('\n'.join(lines)+'\n',encoding='ascii')
if alt:options['supplyB']=True
(root/(stem+'.json')).write_text(json.dumps(options,indent=2))
