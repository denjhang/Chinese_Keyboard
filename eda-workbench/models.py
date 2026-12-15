"""Translate the four local keyboard model sources into module lists, keeping each model separate."""
from pathlib import Path
import json,runpy,math,re,itertools
from collections import defaultdict,Counter
from decimal import Decimal
root=Path(__file__).resolve().parents[1]
E96=list(map(int,'100 102 105 107 110 113 115 118 121 124 127 130 133 137 140 143 147 150 154 158 162 165 169 174 178 182 187 191 196 200 205 210 215 221 226 232 237 243 249 255 261 267 274 280 287 294 301 309 316 324 332 340 348 357 365 374 383 392 402 412 422 432 442 453 464 475 487 499 511 523 536 549 562 576 590 604 619 634 649 665 681 698 715 732 750 768 787 806 825 845 866 887 909 931 953 976'.split()))
def standard(r):
    power=10**(math.floor(math.log10(r))-2)
    return round(min([*E96,1000],key=lambda x:abs(x*power-r))*power,5)
def parse(s):
    return float(re.sub('meg$|[kprnum]$','',s.lower()))*next((k for unit,k in [('meg',1e6),('k',1e3),('u',1e-6),('p',1e-12),('n',1e-9)] if s.lower().endswith(unit)),1)
def ohm(r):return f'{r/1e6:g}M' if r>=1e6 else f'{r/1e3:g}k' if r>=1000 else f'{r:g}r'
def cap(r):return f'{r*1e6:g}u' if r>=1e-6 else f'{r*1e9:g}n' if r>=1e-9 else f'{r*1e12:g}p'
def read(name):return (root/name).read_text(encoding='utf8')
def deck(f):return [t.split() for t in read(f).splitlines()[1:] if t.startswith(('C','R','D','Q','V','E'))]
def new(folder,title,scope):
    global data,modules
    modules=defaultdict(list)
    data=dict(folder=folder,title=title,scope=scope,modules=modules)
def add(m,ref,kind,value,*nets):
    nets=[{'0':'GND','G':'GND','REG':'VREG'}.get(n.upper(),n.upper()) for n in nets]
    modules[m].append(dict(ref=ref,kind=kind,value=value,nets=nets))
def spice(m,p,prefix='',scope=''):
    name=p[0];kind=name[0];val=p[4 if kind=='Q' else 3]
    ref=prefix+name
    nets=[scope+x if x not in ('0','reg','vcc') else x for x in p[1:4 if kind=='Q' else 3]]
    if kind=='Q':
        kind='P' if val in ('P','PP') else 'Q'
        val='PNP' if kind=='P' else 'NPN'
    elif kind=='D':val={'diode':'D','Z6':'6V6','Z8':'8V65'}.get(val,val)
    elif kind=='C':val=cap(parse(val))
    elif kind=='R':
        r=parse(val)
        if name.startswith('Rload'):kind,val='Y','8r'
        elif name.startswith('RK') or '_K' in name or name=='Rcontact':kind='S';val='SPST';ref=prefix+'S'+name[1:]
        elif name.startswith('RW') or name=='R2_4W3':
            kind='W';val=ohm(next(v for v in (1e4,2e4,5e4,1e5,2e5) if v>=r))
            nets=[nets[0],nets[0],nets[1]]
        else:val=ohm({6900:6800,6.1:6.2}.get(r,r))
    else:raise ValueError(p)
    add(m,ref,kind,val,*nets)
def save():
    for mod,parts in modules.items():
        if mod.startswith('Div'):
            for i in range(0,len(parts),10):
                # Draw the right-hand horizontal RC pair with the collector at the right.
                for j in [5,7]:parts[i+j]['nets'].reverse()
    where=root/data['folder']/'eda';where.mkdir(exist_ok=True)
    parts=[p for a in modules.values() for p in a];counts=Counter(p['ref'].upper() for p in parts)
    assert max(counts.values())==1,[k for k,v in counts.items() if v>1]
    nets=Counter(n for p in parts for n in p['nets'])
    print(data['title'],len(parts),len(nets),'singletons',[k for k,v in nets.items() if v==1])
    (where/'modules.json').write_text(json.dumps(data,indent=2,ensure_ascii=False),encoding='utf8')
def kdd():
    new('KDD3786','Jinjiao KDD3786','Model reconstruction   /   Keyboard values inferred   /   Verify IC and switch pinouts')
    blocks=['Power','Oscillator','Tone','Tempo','Sequencer','Drums','Envelope','Chord','Mixer','Right Amp','Left Amp','Interfaces']
    parts=list(json.loads(read('KDD3786/KDD3786.json'))['parts'].values())
    mapping=dict(zip(dict.fromkeys(p['block'] for p in parts),blocks,strict=True))
    ladder=json.loads(read('KDD3786/ladder.json'));total=0
    for p in parts:
        m=mapping[p['block']];ref=p['id'];v=p['value'];n=p['nets'];t=ref[0]
        if ref.startswith('RK'):
            i=int(ref[2:]);m='Keyboard';r=standard(ladder[i-1]['total']-total);total+=r;v=ohm(r)
        elif ref.startswith('SK'):m='Keyboard'
        elif ref.startswith('SP'):t='Y';v='8r'
        elif ref.startswith('LED'):t='D'
        elif t=='R':v=ohm(parse(v))
        elif t=='Q' and v=='9012':t='P'
        elif ref=='K1':t='S'
        elif t in 'IJTK':t='X'
        if ref in ('B1','T1'):m='Power'
        add(m,ref,t,v,*n)
    save()
def jdq33():
    new('JDQ33','Jiaying JDQ-33','Integrated model   /   Divider stages 2 and 3 under review   /   Verify before fabrication')
    group='Power'
    first={'R7':'Oscillator','RK32':'Keyboard','C7':'Dividers','C17':'Voices','RW4a':'Audio','R2_1':'Rhythm Clock','R2_K89':'Beat Logic',
           'R2_28':'Percussion','R1':'Vibrato','R52':'Audio','R55':'Power','C25':'Audio','CBass':'Bass','RW3':'Audio'}
    for p in deck('JDQ33/whole.cir'):
        n=p[0];group=first.get(n,group)
        if n=='Vbat':add(group,'BT1','B','9V','vcc','0')
        elif n=='RW4a':add(group,'RW4','W','5k','top','vol','0')
        elif n=='R2_4W2a':add(group,'2W2','W','5k','r_j9','level','0')
        elif n in ['RW4b','R2_4W2b']:continue
        elif n=='C5':spice(group,[*p[:3],'10n'])
        else:spice(group,p)
    save()
def jdq49(a=False):
    path='JDQ49A' if a else 'JDQ49'
    new(path,'Jiaying JDQ-49'+('A' if a else ''),'Study model   /   Ideal supply rails and shared audio mix   /   Confirm switching against hardware')
    add('Power','BT1','B','12V','vcc','0');add('Power','PS1','X','5V REF','vcc','0','reg')
    model=runpy.run_path(str(root/path/'board.py')) if a else {}
    groups=model['groups'] if a else json.loads(re.search(r'const banks=(\[.*?\])\s*const tones',read(path+'/model.js'),re.S)[1])
    assert sorted(sum(groups,[]))==list(range(49))
    for j,keys in enumerate(groups,1):
        pre=f'G{j}_';ds=deck(f'{path}/active/{keys[0]:02d}.cir')
        m='Keys '+str(j);last='b2';sofar=0;idx=0
        for i,key in enumerate(keys):
            r=parse(next(p[3] for p in deck(f'{path}/active/{key:02d}.cir') if p[0]=='R3'))
            steps=([model['base'][j-1]*1000,model['trim'][j-1]*1000] if i==0 else [1000*v for v in model['segments'][j-1][i-1]]) if a else [standard(r-sofar)]
            for h,v in enumerate(steps):
                idx+=1;end='T'+str(idx)
                if a and i==0 and h==1:
                    add(m,pre+'W1','W','5k',pre+last,pre+last,pre+end)
                else:add(m,pre+'RK'+str(idx),'R',ohm(v),pre+last,pre+end)
                last=end;sofar+=v
            add(m,'S'+str(key+1),'S','NO','reg',pre+last)
        zone='Osc '+str(j)
        for p in ds[2:]:
            n=p[0]
            if n=='R3':continue
            if n=='Ebuf0':break
            if n=='Cin3':zone='Div '+str(j)
            if n=='R13':zone='Tone '+str(j)
            if n=='C2':p=[n,p[2],p[1],p[3]] # horizontal nonpolar symbol, collector on the right
            spice(zone,p,pre,pre)
        for out,net in enumerate(['c6','gate','blend','flute']):
            add('Voice Mix',pre+'MX'+str(out+1),'R','100k',pre+net,'BUS'+str(out+1))
    for i in range(1,5):add('Select','K'+str(i),'S','VOICE '+str(i),'BUS'+str(i),'VOL_IN')
    add('Select','W1','W','10k','VOL_IN','w0','0')
    on=False
    for p in ds:
        if p[0]=='Ebuf1':break
        if p[0]=='CinA0':on=True
        if on:spice('Audio',p)
    for p in deck(path+'/lfo.cir')[3:]:spice('Vibrato',p,'L_','L_')
    if a:
        for p in deck(path+'/K6-0.cir')[3:]:
            if p[0].startswith('Rpull0'):zone='Decode'
            if p[0]=='R1':zone='Clock'
            if p[0]=='R3':p=['RW3',*p[1:]]
            spice(zone,p,'T_','T_')
        add('Decode','K6','S','SPST','T_t14','T_t15')
        add('Percussion','K5','S','RUN','T_t15','D_trigger')
        for p in deck(path+'/drum.cir')[4:]:spice('Percussion',p,'D_','D_')
        for j,s in enumerate(['kick','high']):add('Select','RM'+str(j+1),'R','100k','D_'+s,'VOL_IN')
    save()
if __name__=='__main__':
    kdd();jdq33();jdq49();jdq49(True)
