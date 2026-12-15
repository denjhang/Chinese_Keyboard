"""Generate a procurement cross-reference from the actual six saved pages."""
import csv,json,re,collections
from decimal import Decimal
from pathlib import Path
p=Path(__file__).resolve().parent
read=lambda f:json.loads((p/f).read_text(encoding='utf8'))
doc=read('Jiaying-SDQ-1-readback.json')
stock=read('resistor-stock.json')
bom=collections.defaultdict(list)
for page in doc['schematics']:
    for s in page['dataStr']['shape']:
        if not s.startswith('LIB~') or 'frame_title' in s:continue
        def field(t):return next(x for x in s.split('#@$') if x.startswith('T~'+t+'~')).split('~')[12]
        ref=field('P')
        if not re.fullmatch(r'[12]R\d+',ref):continue
        val=field('N')
        assert val.endswith(('k','r'))
        ohm=Decimal(val[:-1])*(1000 if val[-1]=='k' else 1)
        assert ohm==int(ohm)
        bom[int(ohm)].append((ref,val))
assert sum(map(len,bom.values()))==51
with (p/'resistor-bom.csv').open('w',encoding='utf-8-sig',newline='') as f:
    w=csv.writer(f)
    w.writerow(['references','quantity','label','ohms','package','part','mpn','stock_at_query','checked_utc','catalog'])
    for resistance,rows in sorted(bom.items()):
        m=stock[str(resistance)]
        assert m['stock']>0 and m['package']=='0603'
        code=m['model'][7:11]
        assert int(code[:3])*10**int(code[3])==resistance
        w.writerow([' '.join(n[0] for n in rows),len(rows),rows[0][1],resistance,m['package'],m['id'],m['model'],m['stock'],m['checked'],'https://jlcpcb.com/partdetail/'+m['id']])
print(len(bom),'catalog entries for 51 fixed resistors')
