"""Internal time points retained for digitizer and loaded divider timing."""
from full import root,generate
deck=generate(ms=40,step=1)
lines=[]
for line in deck.splitlines():
    if line.startswith('linearize '):continue
    if line.startswith('wrdata '):
        lines.append('set numdgt=14')
        line='wrdata clock-edge.dat v(clk1) v(v9) v(f8) v(f4) v(f2) v(f1) v(v9,lsp) v(v9,rsp)'
    lines.append(line)
(root/'clock-edge.cir').write_text('\n'.join(lines)+'\n',encoding='ascii')
base=(root/'clock-edge.cir').read_text()
assert base.count('C45 F2 zC45 1e-06')==1
(root/'clock-c45.cir').write_text(base.replace('C45 F2 zC45 1e-06','C45 F2 zC45 1e-12').replace('clock-edge.dat','clock-c45.dat'),encoding='ascii')
