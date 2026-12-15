"""Generate a self-clocked XSPICE reference circuit directly from the shared CAD."""
import argparse,json
from pathlib import Path
root=Path(__file__).resolve().parent
def generate(key=21,tone=0,style=5,mode=1,ms=35,step=2,knobs=(85,85,45,0,50),parts=None,speaker='resistor',cuts=()):
 p=parts or json.loads((root.parent/'KDD3786.json').read_text(encoding='utf8'))['parts']
 links=p['K4'].get('seriesLinks',{})
 if set(cuts)-set(links.values())-{'MELODY'}:raise ValueError('Unsupported open conductor')
 lines=['KDD3786 battery operation - no external clocks',
 '.options method=gear maxord=2 reltol=0.0002 abstol=1p vntol=1u itl4=100',
 '.model flip d_dff(ic=0 clk_delay=30n reset_delay=35n rise_delay=5n fall_delay=5n)',
 '.model decode d_and(rise_delay=20n fall_delay=20n)',
 '.model sense adc_bridge(in_low=0 in_high=0 rise_delay=5n fall_delay=5n)',
 '.model drive dac_bridge(out_low=0 out_high=1 out_undef=0.5 t_rise=50n t_fall=50n)',
 'Vpress press 0 PWL(0 0 1m 0 1.001m 1)']
 def add(*s):lines.extend(s)
 if speaker=='shared':
  # In the mobility analogy the two-port inductance is Bl K^-1 Bl.
  left,right=[p[ref]['params'] for ref in ('SP2','SP1')]
  air=1.2*343**2/(left['Vb']+right['Vb'])
  kl,kr=[1/v['Cms']+air*v['Sd']**2 for v in (left,right)]
  mutual=air*left['Sd']*right['Sd']
  det=kl*kr-mutual**2
  stiffness={'SP2':det/kr,'SP1':det/kl}
  add(f'Kair LmechSP2 LmechSP1 {mutual/(kl*kr)**.5}')
 def sense(node,threshold):
  add(f'Bcmp{node} cmp{node} 0 V=V({node})-{threshold}*V(V9)',f'Aread{node} [cmp{node}] [d{node}] sense')
  return 'd'+node
 def out(node,dig,d,driver='drive'):
  add(f'Awrite{node} [{dig}] [u{node}] {driver}',f'Bhi{node} V9 {node} I=V(u{node})*V(V9,{node})/{d["Rout"]}',f'Blo{node} {node} 0 I=(1-V(u{node}))*V({node})/{d["Rout"]}',f'Cload{node} {node} 0 {d["Cout"]}')
 for i,part in p.items():
  d=part['params'];n=['0' if s=='G' else s for s in part['nets']]
  if i=='W1' and 'MELODY' in cuts:
   assert n[1]=='MELODY'
   n[1]='W1_OPEN'
  a,b=n[:2];ab=a+' '+b
  add('* '+i+' '+' '.join(n))
  if i.startswith('R'):add(f'{i} {ab} {d["ohm"]}')
  elif i.startswith('C'):add(f'{i} {a} z{i} {d["F"]}',f'Resr{i} z{i} {b} {d["ESR"]}')
  elif i.startswith('Q'):
   kind='pnp' if part['value']=='9012' else 'npn'
   add(f'{i} {ab} {n[2]} m{i}',f'.model m{i} {kind}(is={d["Is"]} bf={d["BF"]} br={d["BR"]} cje={d["Cbe"]} cjc={d["Cbc"]})')
   if i=='Q43' and d.get('BVEBO'):
    import math
    bv,ir,slope=[d[k] for k in ('BVEBO','IBEref','VEscale')]
    assert bv>0 and 0<ir<.1 and slope>0 and kind=='npn'
    z=f'((v({n[2]},{b})-{bv})/{slope})'
    lim=math.log(.1/ir)
    add(f'BEB{i} {n[2]} {b} I={ir}*exp(min({z},{lim}))*(1+max(0,{z}-{lim}))')
  elif i.startswith(('D','LED')):
   add(f'D_{i} {ab} m{i}',f'.model m{i} d(is={d["Is"]} n={d["N"]} bv={d["BV"]} ibv=1u)')
  elif i.startswith('SP') and speaker!='resistor':
   bl2=d['Bl']**2
   stiff=1/d['Cms']+(1.2*343**2*d['Sd']**2/d['Vb'] if speaker=='sealed' else 0)
   pair=f'emf{i} {b}'
   if speaker=='shared':stiff=stiffness[i]
   orientation=f'{b} emf{i}' if speaker=='shared' and i=='SP1' else pair
   add(f'Rcoil{i} {a} coil{i} {d["Re"]}',f'Lcoil{i} coil{i} emf{i} {d["Le"]}',
       f'Rmech{i} {pair} {bl2/d["Rms"]}',f'Lmech{i} {orientation} {bl2/stiff}',f'Cmech{i} {pair} {d["Mms"]/bl2}')
  elif i.startswith(('SP','J')):add(f'Rload_{i} {ab} {d["ohm"]}')
  elif i=='B1':add(f'Vbat cell 0 {d["V"]}',f'Rbat cell {a} {d["ohm"]}')
  elif i=='T1':add(f'Rsecondary {ab} {d["ohm"]}',f'Risolated {a} 0 1G')
  elif i.startswith('SK'):
   ctrl='press' if i=='SK'+str(key) else '0'
   add(f'{i} {ab} {ctrl} 0 m{i}',f'.model m{i} sw(ron={d["Ron"]} roff={d["Roff"]} vt=.5 vh=.01)')
  elif i.startswith('W'):
   t=min(.9999,max(.0001,knobs[int(i[1])-1]/100))
   add(f'R{i}a {ab} {d["ohm"]*(1-t)}')
   if b!=n[2]:add(f'R{i}b {b} {n[2]} {d["ohm"]*t}')
  elif i.startswith('K'):
   def contact(x,y,on):
    add(f'R{i}_{x}_{y} {n[x]} {n[y]} {d["Ron" if on else "Roff"]}')
   if i=='K1':contact(0,1,True)
   if i in ('K2','K3'):
    for x,y,positions in part['contacts']:
     contact(x,y,(mode if i=='K2' else style) in positions)
   if i=='K4':
    for x,y,positions in part['contacts']:
     if any(links.get(str(pin)) in cuts for pin in (x,y)):continue
     contact(x,y,tone in positions)
  elif i=='IC1':
   # Parallel next-state logic. ADC and DFF output each account for 5 ns.
   ramp=d['edgeRamp']
   delay=d['cpDelay']-10e-9-ramp/2
   if delay<=0:raise ValueError('IC1 delay below bridge budget')
   add(f'.model sync4520 d_dff(ic=0 clk_delay={delay} reset_delay=35n rise_delay=5n fall_delay=5n)',
       '.model carry4520 d_and(rise_delay=2n fall_delay=2n)',
       '.model toggle4520 d_xor(rise_delay=2n fall_delay=2n)',
       f'.model drive4520 dac_bridge(out_low=0 out_high=1 out_undef=0.5 t_rise={ramp} t_fall={ramp})')
   # Both enables tied high and resets low on this board.
   for base in [0,8]:
    assert n[base+1]=='V9' and n[base+6]=='0'
    clock=sense(n[base],d['threshold'])
    add(f'Cpin{base} {n[base]} 0 {d.get("Cin",7e-12)}')
    for j in range(base+2,base+6):
     first=base+2
     nxt=f'inv{j}'
     if j>first:
      carry=f'q{first}'
      if j>first+1:
       carry=f'carry{j}'
       lower=' '.join(f'q{k}' for k in range(first,j))
       add(f'Acarry{j} [{lower}] {carry} carry4520')
      nxt=f'next{j}'
      add(f'Atoggle{j} [q{j} {carry}] {nxt} toggle4520')
     add(f'Aff{j} {nxt} {clock} null null q{j} inv{j} sync4520')
     out(n[j],f'q{j}',d,'drive4520')
  elif i=='IC2':
   for j in [2,4,6,8,10,12]:
    u,y=n[j-2 if j<=6 else j],n[j-1]
    add(f'Cin{j} {u} 0 {d.get("Cin",7e-12)}',f'Cout{j} {y} 0 {d["Cout"]}',
        f'Bgate{j} ctl{j} 0 V=0.5*(1-tanh(2*(V({u})-{d["threshold"]}*V(V9))))',
        f'Bup{j} V9 {y} I=V(ctl{j})*V(V9,{y})/{d["Rout"]}',
        f'Bdn{j} {y} 0 I=(1-V(ctl{j}))*V({y})/{d["Rout"]}')
  elif i=='IC3':
   assert n[12]=='0'
   clk=sense(n[13],d['threshold']);rst=sense(n[14],d['threshold'])
   for j in range(5):
    src='jn4' if not j else 'jq'+str(j-1)
    add(f'Aj{j} {src} {clk} null {rst} jq{j} jn{j} flip')
   for k,pin in enumerate([3,2,4,7,10,1,5,6,9,11]):
    l,r=('jn4','jn0') if k==0 else ('jq4','jq0') if k==5 else (('jq','jn') if k<5 else ('jn','jq'))
    if k%5:l+=str(k%5-1);r+=str(k%5)
    add(f'Adec{k} [{l} {r}] state{k} decode')
    out(n[pin-1],f'state{k}',d)
   out(n[11],'jn4',d)
  else:raise ValueError(i)
 add('.ic v(TP3)=0 v(TP2)=0 v(VO4)=0 v(VO1)=0',
     '.control','op','print v(v9) v(v8) v(vs) v(rout) v(lout) v(clk1)',
     f'tran 2u {ms}m 0 {step}u','set wr_singlescale','set wr_vecnames',
     'linearize v(clk1) v(f1) v(tempo) v(vib) v(reset) v(beatp) v(trig) v(hc) v(ce) v(chbus) v(lsp) v(rsp) v(v9) v(div) v(vs)',
     'wrdata full.dat v(clk1) v(f1) v(tempo) v(vib) v(reset) v(beatp) v(trig) v(hc) v(ce) v(chbus) v(v9,lsp) v(v9,rsp) v(v9) v(div) v(vs)','quit','.endc','.end')
 if speaker!='resistor':
  lines=[line+' v(emfsp2) v(emfsp1)' if line.startswith('linearize ') else
         line.replace('full.dat',speaker+'.dat')+' v(emfsp2,lsp) v(emfsp1,rsp)' if line.startswith('wrdata ') else line for line in lines]
 return '\n'.join(lines)+'\n'
if __name__=='__main__':
 ap=argparse.ArgumentParser()
 ap.add_argument('--speaker',choices=['resistor','free','sealed','shared'],default='resistor')
 for name,default in dict(key=21,tone=0,style=5,mode=1,ms=35,step=2).items():ap.add_argument('--'+name,type=int,default=default)
 ap.add_argument('--c91-pcb',action='store_true')
 ap.add_argument('--trace-mand',action='store_true',help='W4 only, PCB C91, save internal nodes')
 args=vars(ap.parse_args())
 trace=args.pop('trace_mand')
 pcb=args.pop('c91_pcb') or trace
 if args['speaker']!='resistor' and pcb:ap.error('speaker deck uses the baseline controls')
 if pcb:
  parts=json.loads((root.parent/'KDD3786.json').read_text(encoding='utf8'))['parts']
  c=parts['C91']
  c['params']['F']=c['variants'][1]['F']
  args.update(parts=parts,knobs=(0,0,45,85,50))
 deck=generate(**args)
 if pcb:deck=deck.replace('wrdata full.dat ','wrdata mand_B.dat ')
 if trace:
  probes=''.join(' v('+n+')' for n in 'f4 pluck mp mg mo mw ma linput lin lout me mb vibac v8 vclk fb'.split())
  deck=''.join(line.rstrip() + probes+'\n' if line.startswith(('linearize ','wrdata ')) else line for line in deck.splitlines(True)).replace('mand_B.dat','trace_B.dat')
 filename=args['speaker']+'.cir' if args['speaker']!='resistor' else 'trace_B.cir' if trace else 'mand_B.cir' if pcb else 'full.cir'
 (root/filename).write_text(deck,encoding='ascii')

