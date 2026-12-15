// Model-owned netlist for reference trials, batch rendering and component edits.
function netlist(p,key,flute,volume,format="ngspice"){
 const parts=['SDQ-1 reconstructed circuit - estimated parts, not a factory netlist',
 '* K2 closed, J on battery. K1 and key contacts below are fixed for this run.',
 'Vbat battery 0 '+p.supply,'RJ battery jack 0.02','RK2 jack vcc 0.02',
 '.model N NPN(IS=1e-14 BF=90 VAF=70 CJE=12p CJC=5p TF=5n)',
 '.model ND NPN(IS=1e-14 BF='+p.beta+' VAF=70)',
 '.model NP NPN(IS=1e-13 BF='+p.beta10+' VAF=50)',
 '.model PP PNP(IS=1e-7 BF='+p.beta11+' VAF=40)']
 function part(id,a,b,v){parts.push([id,a,b,v].join(' '))}
 function rc(i,a,b){part('R1_'+i,a,b,p['r'+i])}
 function cap(i,a,b){part('C1_'+i,a,b,p['c'+i])}
 function q(i,c,b,e='0',m='N'){parts.push('QBG'+i+' '+c+' '+b+' '+e+' '+m)}
 rc(10,'vcc','reg')
 for(let i=1;i<=4;i++){
   const is=.003/Math.expm1(p['d'+i]/.033)
   parts.push('.model D'+i+' D(IS='+is+' N=1.276)')
   part('D1_'+i,i===1?'reg':'d'+(i-1),i===4?'0':'d'+i,'D'+i)
 }
 rc(1,'reg','c1');rc(2,'reg','b2');rc(3,'reg','c2');rc(4,'vr','b1')
 cap(1,'c1','b2');cap(2,'c2','b1');q(1,'c1','b1');q(2,'c2','b2')
 part('R1W1','reg','keys',Math.max(.001,p.rw1))
 for(let i=0;i<=28;i++){
   part('Rkey'+(29-i),'keys','tap'+i,28-key===i?.01+p.contact:1e12)
   if(i)part('R2_'+i,'tap'+(i-1),'tap'+i,Math.max(.001,p.ladder[i-1]))
 }
 rc(5,'reg','c3');rc(6,'tap0','b4');rc(7,'trim','b3');rc(8,'vr','c4');rc(9,'reg','vr')
 part('R1W2','reg','trim',Math.max(.001,p.rw2))
 cap(3,'c3','b4');cap(4,'b3','c4');cap(5,'reg','vr')
 q(3,'c3','b3');q(4,'c4','b4')
 cap(6,'c4','feed1');cap(9,'c6','feed2');cap(10,'feed2','0')
 for(let i=0;i<2;i++){
   const a=5+2*i,b=a+1,r=11+i*5,c=7+i*4,bus='feed'+(i+1)
   rc(r+4,'vcc',bus);rc(r,bus,'c'+a);rc(r+3,bus,'c'+b)
   rc(r+1,'c'+a,'b'+b);rc(r+2,'c'+b,'b'+a)
   cap(c,'c'+a,'b'+b);cap(c+1,'c'+b,'b'+a)
   q(a,'c'+a,'b'+a);q(b,'c'+b,'b'+b)
 }
 part('RK1a','c5','k1',flute?.02:1e12);part('RK1c','c8','k1',flute?1e12:.02)
 rc(21,'k1','top');part('RW1a','top','w',Math.max(.001,p.w1*(1-volume)))
 part('RW1b','w','0',Math.max(.001,p.w1*volume));rc(22,'w','b9');rc(23,'drive','speaker')
 q(9,'drive','b9','0','ND');q(10,'vcc','drive','out','NP');q(11,'0','drive','out','PP')
 cap(13,'out','speaker');part('RY','vcc','speaker',p.load)
 parts.push('.options method=gear reltol=0.0001 bypass=0','.ic V(b1)=0.68 V(b3)=0.68 V(b5)=0.68 V(b7)=0.68',
 '.tran 6u 650m 0 6u uic','.end')
 if(format==='LTspice'){
   const pos=parts.findIndex(line=>line.startsWith('.options'))
   parts[pos]='.options method=gear reltol=0.0001 plotwinsize=0 threads=1'
   parts.splice(parts.length-1,0,'.save V(c1) V(c4) V(c5) V(c8) V(vcc) V(speaker)')
 }
 return parts.join('\n')+'\n'
}
if(typeof module!=='undefined')module.exports=netlist




