"""Component anchors and actual ink geometry of A, in shared CAD coordinates."""
from assembly import *
from copper import contours
from PIL import Image
import numpy as np
def anchors(x,y,s):
 for line in s.strip().splitlines():
  tokens=line.split()
  for i in range(0,len(tokens),3):
   id,u,v=tokens[i:i+3]
   parts[id]['at']=[x+int(u)-490,y+int(v)-344]
anchors(500,330,"""
IC2 210 348 W5 221 123 R64 130 182 R65 221 198 C62 310 169
R61 85 538 R62 174 512 W3 174 585 C61 266 515 R63 313 520
Q11 518 165 R11 439 110 C11 440 444 R12 478 269 D11 516 340 D12 516 479
C12 559 225 R13 589 201 R14 589 414 D13 589 478 R15 649 197 Q12 634 298 Q13 708 233
C13 684 348 R16 767 348 R17 727 392 R18 727 478 R19 762 438 C14 799 484
IC1 964 288 R20 1102 117 R21 801 125 C21 799 73
R22 1265 126 R23 1265 172 R24 1265 215 R25 1265 261 R26 1265 307
R27 1265 351 R28 1265 397 R29 1265 442 R30 1265 486 R31 1265 538
K4 1495 282 R32 1521 570 R33 1493 602 C22 1462 523 C23 1521 662
RK1 686 620 RK2 775 620 RK37 962 620 SK1 720 593 SK2 812 593 SK37 989 593
""")
anchors(1980,370,"""
K1 522 133 B1 547 308 C03 593 297 Q01 636 153 C02 638 395 R01 683 227 D05 684 398 C01 732 304
D01 773 198 D02 816 196 D03 772 434 D04 817 433 T1 875 307
Q91 257 306 R91 208 206 C91 267 434 R92 309 346 R93 343 434 R94 344 189 C92 343 269
Q92 386 344 R95 401 204 C93 431 421 W4 205 582 R96 103 1192 R97 101 1308
W1 148 921 W2 103 1375 R105 200 1068
DR1 171 718 QR2 282 729 RR3 221 803 CR2 339 799 QR3 383 693 QR4 383 907 RR4 481 749 RR1 355 841
CR1 181 841 QR1 235 875 RR2 206 947 CR3 484 842 SP1 639 714 J2 451 692
DL1 139 1140 QL2 251 1148 RL3 191 1222 CL2 311 1217 QL3 356 1112 QL4 355 1325 RL4 450 1169 RL1 324 1260
CL1 153 1260 QL1 206 1296 RL2 176 1361 CL3 453 1260 SP2 610 1123 J3 420 1112
""")
anchors(500,970,"""
IC3 270 304 C51 117 118 R51 161 116 C52 228 119 R52 343 71 R53 386 45 C53 387 130 D51 387 188 K3 618 285
D52 114 472 R54 66 575 R55 297 815 R56 254 685 Q51 105 719 Q52 206 719 LED1 128 824 LED2 194 824
RJ1 1992 37 RJ2 1962 457
CT0 164 524 CT1 252 524 CT2 298 524 CT3 388 524
DT0 164 585 DT1 252 585 DT2 298 585 DT3 388 585
RT0 117 585 RT1 211 585 RT2 343 585 RT3 434 585 K2 393 778
D71 569 530 R71 726 154 R72 788 323 R73 922 55 R74 824 245 R75 870 248 R76 968 250
C71 849 87 C72 826 131 C73 824 318 C74 968 350 Q71 904 180
R81 518 786 C81 565 758 D81 587 682 R82 653 592 R83 653 772 Q81 634 682 C82 603 771 C83 681 653
R84 756 617 R85 734 714 Q82 739 765 C84 795 651 R86 862 652 R87 902 536 R88 902 693 R89 961 536 C85 990 592 C86 856 749
Q83 944 652 Q84 944 764 R90 863 840
R41 1013 320 Q41 1084 242 R42 1100 54 C41 1133 164 R43 1163 54 D41 1163 305 C42 1191 92 Q42 1207 181
C43 1226 313 R44 1225 55 C44 1254 93 C45 1043 528 D42 1043 732 D43 1075 659 C46 1104 732 R45 1103 563
Q43 1148 657 D44 1205 599 R46 1253 548 R47 1298 548 C47 1276 658 C48 1326 599 R48 1361 546 Q44 1343 656 Q45 1239 732 C49 1361 746 R49 1194 759
R101 1322 96 C101 1322 306 R102 1396 163 C102 1395 96 Q101 1417 246 R103 1434 57 C103 1463 95 C104 1488 312
R104 1438 577 C105 1438 671 J1 1401 758
""")
for i in range(3,37):
 for k in ('RK','SK'):parts[k+str(i)]['at']=None
for id,p in parts.items():assert 'at' in p,id
for i in range(3,37):
 for k,y in [('SK',1840),('RK',1760)]:parts[k+str(i)]['at']=[187+(i-1)*57,y]
# Test pad proximity to dark drill marks. This is an optical check, never continuity.
from PIL import ImageFilter
bmap=np.array(Image.open('B.png').convert('L').filter(ImageFilter.GaussianBlur(2.8)))
for p in parts.values():
 if p['board']=='X':
  p['padCheck']=['外设示意']*len(p['pads'])
  continue
 x,y=(535,440) if p['board']=='M' else (360,1130)
 p['padCheck']=[]
 for u,v in p['pads']:
  patch=bmap[y+v-8:y+v+9,x+u-8:x+u+9]
  state='邻近墨点' if patch.min()<=112 else '待复核'
  if p['id'][0] in 'KW':state='触点示意'
  if len(p['padCheck'])+1 in p.get('unverifiedPads',[]):state='未见回接'
  p['padCheck'].append(state)
 if '待复核' in p['padCheck']:p['placement']='估位，待核'
print('Footprint estimates',sum('估位' in p['placement'] for p in parts.values()))
from components import enrich
enrich(model)
from rhythm_photo import attach
attach(model)
# B, melody board. Intermediate points are manually traced centre lines
# in board coordinates, fixed endpoints always come from the pin table.
model['foilRoutes']=[]
model['supplyB']={'pins':{'Q91.1':'V9','R95.1':'V9'},'source':'图 B 旋律板，QL3 集电极到 R95 上端、Q91 集电极及 IC2 第 14 脚的铜箔判读。图 A 两处为 V8，实物未测通断。'}
model['paperJumpers']=[]
holes={}
for net,a,b,height,color in [('T3',(523,135),(219,325),11,'#d8bc8c'),('T6',(270,135),(280,332),5,'#b5c9d5')]:
 key='BJ'+net[1]
 pins=[key+'.1',key+'.2']
 holes.update(zip(pins,[a,b]))
 model['paperJumpers'].append(dict(id=key,board='R',net=net,pins=pins,points=[[*a,height],[*b,height]],
  color=color,bare=True,ref='图 B 虚线，元件面跨接推定，高度示意，非实物版定位'))
for key,net,a,b in [('BS1','S1',(1509,99),(1611,99)),('BS2','S2',(1508,125),(1611,125)),('BSG','G',(1466,152),(1514,196))]:
 pins=[key+'.1',key+'.2']
 holes.update(zip(pins,[a,b]))
 model['paperJumpers'].append(dict(id=key,board='R',net=net,pins=pins,points=[[*a,6],[*b,6]],
  color='#bbd3cb',bare=True,ref='图 B · 4017 左侧虚线跨接候选，元件面高度估计，实物版未测。'))
def foil(net,a,b,*turns,board='M',supplyB=False):
 def pad(pin):
  if pin in ('SP1.2@M','SP2.2@M'):
   assert board=='M'
   return next(e['end'] for e in model['external'] if e['source']==pin[:3] and e['pin']==2 and e['net']==net)
  if pin in holes:
   assert board=='R' and any(pin in j['pins'] and j['net']==net for j in model['paperJumpers'])
   return holes[pin]
  if pin=='@'+net:
   return next(w['diagram'+board] for w in model['wires'] if w['net']==net)
  ref,i=pin.split('.')
  p=parts[ref]
  expected=p['nets'][int(i)-1]
  if supplyB:expected=model['supplyB']['pins'].get(pin,expected)
  assert p['board']==board and expected==net,pin
  return p['pads'][int(i)-1]
 model['foilRoutes'].append(dict(board=board,net=net,pins=[a,b],
  points=[pad(a),*turns,pad(b)],source='图 B '+board+' · 手工描线，转折点估计，未测通断'))
 if supplyB:model['foilRoutes'][-1].update(supplyB=True,source=model['supplyB']['source'])
foil('G','IC2.7','@G')
foil('G','@G','R20.2',(2015,498),(1852,498))
foil('G','R20.2','C91.2',(1852,498),(1804,498),(1794,489),(1794,449),(1775,426),(1743,426),(1723,447),(1723,486),(1712,498),(1473,498))
foil('G','C91.2','R93.2',(1473,498),(1419,498))
foil('G','R93.2','Q92.3',(1419,498),(1358,498))
foil('V9','QL3.1','R95.1',(1103,154),(1119,190),(1146,190),(1168,246),(1304,246),(1324,226),supplyB=True)
foil('V9','R95.1','Q91.1',(1335,186),(1426,186),supplyB=True)
foil('V9','Q91.1','IC2.14',(1614,202),(1667,241),supplyB=True)
foil('VIB','IC2.8','@VIB')
foil('VIB','C21.1','@VIB')
foil('TEMPO','IC2.6','@TEMPO',(1780,208))
foil('VIBAC','C21.2','R20.1')
foil('VIBAC','C21.2','R91.1',(1779,344),(1751,321),(1683,321),(1666,342))
foil('MB','R91.2','Q91.2')
foil('ME','Q91.3','R92.1')
foil('ME','R92.1','C91.1')
foil('MP','R94.2','C92.1')
foil('MG','C92.2','R92.2')
foil('MG','R92.2','Q92.2')
foil('MG','Q92.2','R93.1')
foil('MO','R95.2','C93.1',(1351,249))
foil('MO','R95.2','Q92.1')
foil('TP0','R61.1','IC2.1',(1685,165))
foil('TP1','IC2.2','IC2.3')
foil('TP1','IC2.3','R62.1',(1719,118))
foil('TP2','IC2.4','IC2.5')
foil('TP2','IC2.5','C61.1',(1761,162),(1769,155))
foil('TP3','R61.2','C61.2')
foil('TP3','C61.2','W3.2',(1942,88))
foil('TP4','R62.2','W3.1',(1905,122))
foil('VO1','IC2.9','IC2.10')
foil('VO1','IC2.9','C62.1')
foil('VO2','IC2.11','IC2.12')
foil('VO2','IC2.12','R65.1')
foil('VO3','IC2.13','R64.1',(1704,255),(1672,276))
foil('VO4','R64.2','W5.2')
foil('VO4','R64.2','C62.2',(1685,350),(1751,350))
foil('VO4','C62.2','W5.3')
foil('VO5','R65.2','W5.1')
foil('VCLK','IC1.1','R21.2',(79,206),(79,294),(86,302),board='R')
foil('FB','IC1.3','R19.2',board='R')
foil('DIV','R19.1','C14.1',(38,300),(45,309),(107,330),(115,337),board='R')
def tone(net,a,b,*turns):
 foil(net,a,b,*turns,board='R')
def rhythm(net,a,b,*turns):
 foil(net,a,b,*[(1240+x,y) for x,y in turns],board='R')
rhythm('CLK3','IC3.14','C52.1')
rhythm('RESET','IC3.15','R51.1')
rhythm('RESET','R51.1','K3.7',(273,159),(254,172),(196,172),(190,179),(190,251),(183,257))
rhythm('G','R51.2','BSG.1')
rhythm('G','BSG.1','K3.8',(191,152),(174,170),(174,221),(169,227))
rhythm('G','BSG.2','C52.2')
rhythm('S1','BS1.2','IC3.2',(389,99),(425,134))
rhythm('S2','BS2.2','IC3.4',(371,179),(382,191))
rhythm('S8','K3.1','K3.2')
rhythm('S8','K3.1','IC3.9',(141,286),(141,313),(150,317),(210,318),(265,294))
rhythm('S4','K3.3','K3.4')
rhythm('S4','K3.3','D51.1',(-10,286),(-10,326),(211,328),(303,290),(331,282))
rhythm('S3','K3.5','CT3.1',(-158,285),(-158,316),(-124,316),(-104,338),(207,340),(308,302),(420,302),(420,247))
rhythm('TRIG','DT2.2','K2.1',(582,253),(540,311))
rhythm('BEATP','C53.2','K2.4',(384,419),(433,419),(474,427),(539,427))
rhythm('CLK3','C52.1','R63.2')
rhythm('G','IC3.13','C52.2',(327,201))
rhythm('V9','IC3.16','C51.1')
rhythm('S1','IC3.2','CT0.1',(427,134),(478,134))
rhythm('S2','IC3.4','CT1.1')
rhythm('S6','IC3.5','CT2.1')
rhythm('S3','IC3.7','CT3.1')
rhythm('P0','CT0.2','RT0.1')
rhythm('P0','RT0.1','DT0.1')
rhythm('P1','CT1.2','RT1.1')
rhythm('P1','CT1.2','DT1.1',(543,194))
rhythm('P2','CT2.2','RT2.1')
rhythm('P2','RT2.1','DT2.1')
rhythm('P3','CT3.2','RT3.1')
rhythm('P3','RT3.1','DT3.1')
rhythm('TRIG','DT0.2','R55.1')
rhythm('TRIG','DT0.2','DT1.2')
rhythm('TRIG','DT1.2','DT2.2')
rhythm('TRIG','DT2.2','DT3.2')
rhythm('TRIG','DT3.2','R56.1')
rhythm('G','RT0.2','R55.2')
rhythm('G','RT0.2','RT1.2',(490,39),(490,65),(479,75))
rhythm('G','RT2.2','LED1.2',(550,112),(633,112),(642,120))
rhythm('G','LED1.2','RT3.2',(642,194),(567,194),(554,178),(486,178))
rhythm('G','IC3.8','RT2.2',(387,267),(375,257),(375,200),(355,185),(355,83),(388,83),(431,121),(526,121))
rhythm('S0','IC3.3','D52.1')
rhythm('S4','IC3.10','D51.1',(352,248),(364,260))
rhythm('DOWN','D52.2','R54.1')
rhythm('DOWN','D52.2','R52.1')
rhythm('DOWN','R54.1','D51.2')
rhythm('DOWN','D51.2','C53.1')
rhythm('BEATP','C53.2','R53.1',(323,410))
rhythm('G','R53.2','R52.2',(323,480),(417,480))
tone('F8','IC1.11','R30.1',(137,77),(218,77))
tone('F8','R30.1','R31.1')
tone('F8','R31.1','R29.1')
tone('F4','IC1.12','R28.1',(144,91),(219,91),(257,71),(380,71))
tone('F4','R28.1','R26.1')
tone('F4','R26.1','R27.1')
tone('F2','IC1.13','R25.1',(151,105),(220,105),(256,83),(393,83),(418,71),(487,71))
tone('F2','R25.1','R24.1')
tone('F2','R24.1','R23.1')
tone('F1','IC1.14','R22.1',(156,119),(221,119),(258,96),(401,96),(426,83),(612,83))
tone('T1','R26.2','R23.2',(444,113),(574,113),(585,118))
tone('T1','R23.2','R22.2')
tone('T1','R22.2','K4.1')
tone('T2','R24.2','K4.2',(562,181),(544,181))
tone('T3','R29.2','R27.2',(364,121),(404,121),(413,152),(447,152))
tone('T3','R27.2','R25.2')
tone('T3','R25.2','K4.3',(480,134),(480,181),(467,181))
tone('T5','R31.2','K4.5',(307,182))
tone('T6','R30.2','BJ6.1')
tone('T6','R28.2','BJ6.1',(385,159),(332,159),(320,120),(287,120))
tone('T6','R30.2','K4.6',(246,181))
tone('T6','R28.2','K4.4',(386,159))
tone('BRIGHT','K4.8','C22.1',(206,221),(206,192),(231,130),(253,108),(404,108),(437,96),(602,96),(622,113),(641,137))
tone('PICK','K4.7','R32.1',(638,221),(657,221),(657,165),(666,154),(729,154))
tone('LP','R32.2','R33.1')
tone('LP','R33.1','C23.1')
tone('MELODY','C22.2','R33.2',(714,139),(738,132),(768,132),(775,141))
tone('T3','R25.2','BJ3.1')
tone('T3','K4.10','BJ3.2',(229,280),(229,315))
tone('T6','K4.9','BJ6.2',(472,280),(472,318),(293,318))
tone('PLUCK','K4.11','@PLUCK',(638,250),(638,246),(654,246),(654,313),(649,319),
 (567,319),(523,333),(310,333),(289,346),(273,346),(254,333),(238,333),(209,355))
foil('PLUCK','R94.1','@PLUCK')
tone('MELODY','R33.2','@MELODY',(693,165),(678,174),(675,322),(664,333),
 (568,333),(522,346),(312,346),(287,359),(271,359),(251,346),(242,346),(224,370))
foil('RINPUT','CR1.2','W1.1',(843,81),(908,81))
foil('RIN','CR1.1','QR1.2',(835,166),(835,303))
foil('RIN','QR1.2','RR1.2',(659,404),(604,404),(594,395),(594,367))
foil('RIN','RR1.2','CR2.2')
foil('ROUT','QR3.3','CR3.2',(727,215))
foil('ROUT','CR3.2','QR4.3',(689,346))
foil('ROUT','QR4.3','RR1.1')
foil('ROUT','RR1.1','CR2.1')
foil('RE','QR1.3','RR2.1',(816,385))
foil('RLO','QR1.1','QR2.3')
foil('RLO','QR2.3','RR3.2')
foil('RLO','RR3.2','QR4.2')
foil('RB','DR1.2','QR2.2')
foil('RB','QR2.2','RR3.1')
foil('RHI','QR3.2','RR4.1')
foil('RHI','RR4.1','DR1.1')
foil('RHI','RR4.1','QR2.1')
foil('RSP','RR4.2','CR3.1')
foil('RSP','RR4.2','SP1.2@M',(706,149))
foil('MW','C93.2','W4.2',(1524,151),(1541,144),(1541,127))
foil('MA','R96.1','W4.1',(1486,87),(1580,87))
foil('LV','R97.2','W2.1')
foil('LINPUT','R97.1','CL1.2',(1155,127))
foil('LINPUT','CL1.2','R96.2',(1199,206),(1210,213),(1285,213),(1297,206),(1297,111),(1308,99))
foil('LIN','CL1.1','RL1.2')
foil('LIN','RL1.2','QL1.2')
foil('LE','QL1.3','RL2.1')
foil('LLO','QL1.1','QL2.3')
foil('LLO','QL1.1','QL4.2')
foil('LLO','QL4.2','RL3.2')
foil('LB','DL1.2','QL2.2')
foil('LB','QL2.2','RL3.1')
foil('LHI','RL4.1','QL3.2')
foil('LHI','RL4.1','DL1.1')
foil('LHI','DL1.1','QL2.1',(1000,227))
foil('LOUT','QL3.3','CL3.2')
foil('LOUT','CL3.2','RL1.1')
foil('LOUT','RL1.1','QL4.3',(1079,264),(1057,326),(1014,349),(1014,403),(1020,411))
foil('LSP','RL4.2','SP2.2@M')
foil('LSP','CL3.1','SP2.2@M')
foil('V9','QR3.1','QL3.1',(852,122),(861,137),(873,206),(880,213),(923,213),(975,154))
foil('MIXAC','C104.1','C103.2')
foil('MIXAC','C103.2','W2.2',(470,466),(598,466),(688,402),(731,389),(753,413),(807,413),
 (865,349),(990,349),(996,357),(996,427),(1003,434),(1215,434),(1230,416))
model['sharedPads']=[['RL1.1','CL2.1'],['RL1.2','CL2.2']]
# Zero-based contact index -> series conductor, shared by both solvers.
parts['K4']['seriesLinks']={str(parts['K4']['nets'].index(j['net'],8)):j['id'] for j in model['paperJumpers'] if j['id'] in ('BJ3','BJ6')}
parts['K4']['seriesLinks']['10']='PLUCK'
from gate_photo import attach_gate
attach_gate(model)
from tone_photo import attach as attach_tone
attach_tone(model)
Path('circuit.js').write_text('const CAD='+json.dumps(model,ensure_ascii=False),encoding='utf8')
Path('KDD3786.json').write_text(json.dumps(model,ensure_ascii=False,indent=1),encoding='utf8')
