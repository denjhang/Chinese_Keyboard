"""Minimize cumulative timing error for the SDQ-1 keyboard with standard E96 values."""
from pathlib import Path
import re,json,itertools,sys
folder=Path(__file__).resolve().parent
net=(folder.parent/'SDQ-1.cir').read_text()
target=list(map(int,re.findall(r'^R2_\d+ tap\d+ tap\d+ (\d+)$',net,re.M)))
base=sum(float(re.search('^'+ref+r' \w+ \w+ ([\d.]+)',net,re.M)[1]) for ref in ('R1_6','R1W1'))
nominals=[v*10 for v in (191,196,200,205,210,215,221,226,232,237,243,249,255,261,267,274,280,287,294,301,309,316,324,332,340,348,357,365,374,383,392,402,412,422,432,442,453,464,475,487,499,511,523,536,549,562,576,590,604,619,634,649,665,681,698,715,732,750,768,787,806,825,845,866,887,909,931,953,976,1000)]
fixed=sorted(set(map(int,re.findall(r'^R1_\d+ \w+ \w+ (\d+)$',net,re.M))))
stockfile=folder/'resistor-stock.json'
stock=json.loads(stockfile.read_text()) if stockfile.exists() else {}
def choose(exclude):
    pool=[v for v in nominals if v not in exclude]
    states={0:(0,[])}
    for r,t in zip(target,itertools.accumulate(target)):
        result={}
        for total,(loss,seq) in states.items():
            for v in pool:
                if abs(v/r-1)>.04 or (seq and v<=seq[-1]):continue
                new=total+v
                err=(new-t)/(base+t)
                cost=loss+err**2+0.0001*(v/r-1)**2
                if new not in result or result[new][0]>cost:result[new]=(cost,seq+[v])
        states=result
    return min(states.values())[1]
if __name__=='__main__':
    values=choose({int(k) for k,v in stock.items() if not v.get('stock',0)})
    print(values)
    print('Largest cumulative deviation',max(abs(a-b)/(base+b) for a,b in zip(itertools.accumulate(values),itertools.accumulate(target))))
    data=dict(zip(['2R'+str(i) for i in range(1,29)],values,strict=True))
    (folder/'resistor-values.json').write_text(json.dumps(data,indent=2))
    print('fixed',fixed)
