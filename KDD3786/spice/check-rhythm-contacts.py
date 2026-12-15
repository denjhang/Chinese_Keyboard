"""Check all K2/K3 contact stamps in the two input decks, before solving."""
from full import generate,root
from subprocess import check_output
import json,math

cad=json.loads((root.parent/'KDD3786.json').read_text(encoding='utf8'))
parts=cad['parts']
js="""
const solve=require('./transient'),cad=require('./KDD3786.json')
const result=[]
for(let mode=0;mode<2;mode++)for(let style=0;style<6;style++){
 const {names,res}=solve(cad,{mode,style,compile:true})
 names.push('G')
 result.push(res.map(([a,b,g])=>[names[a],names[b],g]))
}
console.log(JSON.stringify(result))
"""
stamps=json.loads(check_output(['node','-e',js],cwd=root.parent))
for mode in range(2):
 for style in range(6):
    rows=stamps[6*mode+style]
    closed=[]
    lines=generate(mode=mode,style=style).splitlines()
    switch=[line.split() for line in lines if line.startswith(('RK2_','RK3_'))]
    assert len(switch)==12
    for name,a,b,r in switch:
        ref,u,v=name[1:].split('_')
        part=parts[ref]
        a,b=['G' if k=='0' else k for k in (a,b)]
        assert [a,b]==[part['nets'][int(k)] for k in (u,v)]
        matches=[j for j,(x,y,g) in enumerate(rows) if (x,y)==(a,b) and math.isclose(g,1/float(r))]
        assert matches,(mode,style,name)
        rows.pop(matches[0])
        if float(r)==part['params']['Ron']:closed.append((a,b))
    expected=[('TRIG',['CYM','CHG'][mode]),('BEATP',['DRUM','CHORD'][mode]),
              ('RESET',['S8','S8','S4','S4','S3','S2'][style])]
    if style<3:expected.append(('G','S2' if style==0 else 'S1'))
    assert sorted(closed)==sorted(expected),(mode,style,closed)
print('PASS 12 K2/K3 states, 144 matched ngspice and transient conductances')
