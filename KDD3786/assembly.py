from build import *
group('弹拨与包络','M',975)
read("""
R91 8.2k VIB MB|543 341 543 248
Q91 3DG201 V8 MB ME|490 202 506 235 471 229
C91 1u ME G|497 390 498 462
R92 75k ME MG|506 319 407 322
R93 7.5k MG G|445 373 444 465
R94 30k PLUCK MP|406 127 407 211
C92 47n MP MG|407 235 407 287
R95 5.1k V8 MO|349 212 350 298
Q92 3DG201 MO MG G|367 366 403 371 383 408
C93 4.7u MO MW|376 209 372 160
W4 10k MA MW G|593 110 593 285 593 457
R96 2.2k MA LIN|503 99 421 96
R97 750 LIN LV|25 95 24 183
W2 10k LV MIX G|250 110 250 288 250 462
""")
parts['C91']['note']='A 为 1 µF，B 为 0.5 µF，计算采用 A'
group('单指和弦','R')
read("""
R41 10k CHG CG|473 412 566 411
Q41 3DG201 HC CG G|617 393 585 410 617 459
R42 51k F2 HC|519 392 602 392
C41 22n HC HB|635 393 672 393
R43 51k F1 HB|775 331 776 412
D41 2CK44 HB G|880 409 879 454
C42 2200p HB HO|747 353 748 381
Q42 3DG201 HO HB HC|731 381 692 393 730 412
C43 22u HC G|748 413 748 456
R44 5.1k V8 HO|1155 379 1235 379
C44 4.7u HO CHBUS|933 356 967 332
C45 1u CG GD|1016 410 1016 453
D42 2CK44 GD G|880 380 955 380
D43 2CK44 GB GD|994 409 900 409
C46 1u GB G|1261 374 1261 414
R45 100k V8 GB|1035 334 1036 409
Q43 3DG201 GB GQ G|1070 378 1057 410 1084 454
D44 2CK44 CB GQ|1231 408 1104 412
R46 51k V8 CE|1350 359 1445 359
R47 51k CG CB|1492 343 1494 420
C47 22n CE CB|1361 385 1361 415
C48 2200p CB CC|862 355 899 355
R48 5.1k V8 CC|1395 411 1395 459
Q44 3DG201 CC CB CE|1335 383 1287 384 1324 417
Q45 3DG201 CE CG G|1463 374 1433 412 1469 461
C49 33u CE G|1396 411 1396 459
R49 10k CHORD CG|1527 358 1520 381
""")
group('混音与话筒','M')
read("""
R101 620k CHBUS MIX|264 238 259 323
C101 2200p CHBUS G|297 238 292 325
R102 270k MIX PRE|289 380 292 451
C102 2200p MIX PRE|322 380 322 432
Q101 3DG201 PRE MIX G|376 325 345 354 372 376
R103 10k V8 PRE|353 392 353 461
C103 4.7u PRE MIXAC|399 458 455 458
C104 47n MIXAC G|418 420 464 421
R104 75k MIX MICAC|551 356 550 437
C105 1u MIC MICAC|503 375 504 418
R105 3k V9 MIC|537 81 607 81
W1 10k MELODY MIXAC G|912 110 912 287 912 461
""")
# manual placement of the two complementary output stages
for j,(suffix,src) in enumerate([('R','MELODY'),('L','LIN')]):
 group('右声道主旋律' if not j else '左声道伴奏','M',975*j)
 coords=[
 [[832,141,832,94],[665,356,600,354],[635,384,592,383],[803,295,829,325,809,368],[775,383,772,466],[780,205,804,242,782,275],[749,237,746,310],[803,141,808,211],[778,84,767,124,728,124],[722,410,718,354,683,363],[782,159,700,162],[700,206,699,256]],
 [[198,158,199,108],[122,191,205,189],[122,191,205,189],[163,270,198,221,202,267],[201,290,204,379],[81,252,68,284,116,287],[63,308,65,382],[23,211,20,267],[60,154,41,195,70,227],[196,405,158,362,145,411],[23,183,24,95],[92,129,92,179]]
 ][j]
 for row,xy in zip(['C1 10u IN @','R1 51k OUT IN','C2 2200p OUT IN','Q1 3DG201 LO IN E','R2 51 E G','Q2 3DG201 HI B LO','R3 10k B LO','D1 2CK44 HI B','Q3 9013 V9 HI OUT','Q4 9012 G LO OUT','R4 750 HI SP','C3 100u SP OUT'],coords):
  id,v,*ns=row.split()
  part(id[0]+suffix+id[1],v,' '.join(src if n=='@' else n if n in ('V9','G') else suffix+n for n in ns),*xy)
group('外接与键床','X')
read("""
SP1 8Ω/0.5W V9 RSP|1960 215 2020 215
SP2 8Ω/0.5W V9 LSP|120 215 180 215
J1 MIC MIC G|320 140 385 140
J2 OUT V9 RSP|1800 140 1870 140
J3 OUT V9 LSP|450 140 520 140
B1 9V BAT G|710 140 810 140
T1 220/12V AC1 AC2|1150 140 1260 140
""")
for i in range(37):
 x=175+i*50
 part('RK'+str(i+1),'待测',('KEY' if not i else f'K{i}')+f' K{i+1}',x,351,x+34,351,comment='A 只给首尾抽头，仿真按等比频率估算')
 part('SK'+str(i+1),'NO',f'K{i+1} G',x+34,387,x+34,447)
# Correct after comparing A and B. Pin groups in B are in drawing coordinates.
def mod(id,n=None,p=None,note=''):
 a=parts[id]
 if n:a['nets']=n.split()
 if p:a['pads']=[list(x) for x in zip(p[::2],p[1::2])]
 if note:a['note']=note
mod('R90','CYM NG')
mod('R105',p=[551,356,550,437])
mod('R104',p=[263,194,278,150])
mod('R84',p=[424,108,423,184])
mod('R85',p=[461,80,459,156])
mod('R48',p=[1527,358,1520,381])
mod('R49',p=[1599,398,1597,436])
mod('R54',p=[1635,344,1634,436])
mod('R52',p=[1492,343,1494,420])
mod('R47',p=[1450,510-100,1450,458])
mod('R73',p=[244,152,233,257])
mod('R26',p=[431,54,430,134],note='图 B 推定。左侧 F4 电阻下端沿约 y=111 的铜箔通第一档，按图 A 为 20 kΩ。')
mod('R27',p=[460,52,461,135],note='图 B 推定。右侧 F4 电阻下端通 R25 与第三档，按图 A 为 15 kΩ。')
mod('C23',p=[798,62,798,34],note='B 图右侧两只 4.7 kΩ 上端共接 0.047 µF 下端，上端为地。实物《主板正面右侧》4R11、4R12 旁绿色电容，未实测。')
mod('R32',p=[752,148,753,50],note='B 图靠近 K4 的左侧 4.7 kΩ，下端为 PICK，上端接 C23。')
mod('R33',p=[775,54,775,169],note='B 图右侧 4.7 kΩ，上端接 C23，下端与 C22 汇合。')
mod('R11',p=[608,81,537,80],note='B 图旋律板上沿 51 Ω，两侧分别接电池母线与 8 V 母线。')
mod('C11',p=[219,97,218,136],note='B 图旋律板左上 220 µF，正极接 8 V 母线。')
for ref in ('R11','C11'):parts[ref]['board']='M'
mod('C12',p=[1033,75,1032,34],note='B 图 100 µF，上端为地，下端接 Q11 发射极。')
mod('Q11',p=[969,136,1012,143,1042,121],note='B 图左侧集电极接 8 V，右侧发射极接 100 µF 正端。')
mod('D11',p=[1009,85,1012,112],note='按 A 图稳压管阴极接 Q11 基极。B 图该处文字与 A 图不一致。')
mod('D12',p=[984,83,982,38],note='B 图上端接地，下端接 DZ。')
mod('R14',p=[1318,152,1317,78],note='3R5，B 图竖放 5.1 kΩ，靠近限幅二极管。')
mod('R13',p=[1239,144,1279,153],note='等效偏置。A 图 16 kΩ 带星，B 图为固定电阻串微调。实物 3R3 的 12K 孔未见装阻，背面另有微调，等效阻值待测。')
mod('R15',p=[1072,148,1070,72],note='B 图 4.3 kΩ，下端接 VS，上端接 Q13 基极。')
mod('Q13',p=[1175,132,1202,99,1174,57],note='B 图下端接 VS，上端发射极接 C13。')
mod('C13',p=[1220,81,1193,56],note='B 图斜置，连接两只振荡管的发射极。')
mod('R17',p=[1142,44,1139,144],note='基准版沿用旧等效接法。图 2A 与实物 3R6、3R7、3R8 的独立分压网络见反馈对照。')
mod('R18',p=[1103,144,1104,39],note='3R7，B 图 510 Ω，上端接地。')
mod('R43',p=[802,159,800,311],note='B 图左侧 51 kΩ，下端经铜箔至和弦管基极。')
mod('R44',p=[775,331,776,412],note='B 图 5.1 kΩ，上端接 8 V，下端接 HO。')
mod('C44',p=[862,355,899,355],note='B 图和弦输出左侧横置 4.7 µF。')
mod('C48',p=[825,153,822,222],note='B 图两只 51 kΩ 之间的电容，端子次序待复核。')
mod('R55',p=[1959,178,1958,258])
mod('D52',p=[1599,378,1604,282])
mod('R53',p=[1563,373,1563,462])
mod('R21','VIB VCLK',[134,437,134,325],note='B 图 47 kΩ 下端与颤音出线孔共孔，上端沿铜箔至 IC1.1。')
mod('Q43','GQ GB G')
mod('R103',p=[288,380,292,451])
mod('R102',p=[353,392,353,461])
mod('C101',p=[324,318,324,354])
mod('C45',p=[1016,410,1016,453])
mod('R19',p=[38,261,38,130],note='图 B 左边竖装 10 kΩ，上端接 IC1.3，下端通 C14 正端。')
mod('C14',p=[116,409,114,454])
mod('R96','MA LIN')
mod('R97','LIN LV')
mod('R89',p=[243,152,241,172])
mod('Q11','V8 REF VS')
mod('IC1',n='VCLK V9 FB NC4 NC5 NC6 G G CLK1 V9 F8 F4 F2 F1 G V9')
ic=parts['IC1']
ic['pads']=ic['pads'][:8][::-1]+ic['pads'][8:][::-1]
ic['note']='B 图按左列自下而上 1–8、右列自上而下 9–16 追线。1 脚通 R21、3 脚通 R19、7 和 8 脚同地。实拍版芯片位置不同，脚序待复核。'
mod('K1',p=[2190,340,2280,340])
mod('IC2',p=sum(([1685+i*19,183] for i in range(7)),[])+sum(([1685+i*19,241] for i in reversed(range(7))),[]),
    note='《节奏板-正面右侧》实装 MC14069U。B 图上排从左到右为 1–7，6 脚输出节奏速度，下排 8 脚输出颤音。')
mod('R61',p=[1673,165,1673,89])
mod('R62',p=[1701,118,1787,122])
mod('W3',p=[1905,128,1942,96,1942,430],note='图 B 上方内侧焊片通 R62，外侧焊片通 C61。按图 A 变阻器等效端子编号，未确认滑臂机械顺序。下端焊片未见回接铜箔，第三端只在电气模型中并入 TP3。')
parts['W3']['terminalLands']=[[42,51],[54,43],[54,43]]
parts['W3']['unverifiedPads']=[3]
mod('C62',p=[1796,326,1795,381])
mod('C61',p=[1832,155,1831,86])
mod('R64',p=[1672,285,1670,381])
mod('R65',p=[1715,289,1715,369])
mod('W5',p=[1747,369,1650,417,1746,408],note='图 A 为 10 kΩ，图 B 滑臂接 VO4。《节奏板-正面右侧》和《节奏板-全部》可见跨孔固定电阻，疑似棕绿红，1.5 kΩ 待实测。')
mod('R63','TEMPO CLK3',[1526,359,1532,173],note='图 A 中 IC2 第 6 脚串联 47 kΩ 至 IC3 第 14 脚。图 B 位于节奏板 4017 左侧。')
parts['R63']['board']='R'
mod('C52','CLK3 G',[1557,173,1557,202],note='B 图 0.022 µF，与 R63 形成节奏时钟低通。')
mod('R54','DOWN LGB')
mod('R55','TRIG G')
group('外接与键床','X')
part('RJ1','51k','V9 JACKR',1740,90,1810,90)
part('RJ2','51k','V9 JACKL',465,90,535,90)
mod('J2','JACKR RSP')
mod('J3','JACKL LSP')
mod('K2','TRIG CYM CHG BEATP DRUM CHORD')
mod('K3','S8 S8 S4 S4 S3 S2 RESET G S1 S2', [1022,190,1096,190,1171,190,1246,190,1321,190,1396,190,1080,226,1280,253,1400,278,1040,278],note='左联选择复位。右联第 1 档接 Q2，第 2、3 档接 Q1。按抑制该支路建模。')
mod('R52','DOWN G')
mod('D51','S4 DOWN',note='实物资料图2A，2D1 与 2D2 共阴极，跨过 15 脚复位线。')
mod('R53','BEATP G')
mod('C53','DOWN BEATP',note='图2A 的 2C3，正端接重拍二极管，负端经 3 kΩ 下拉并送 K2。')
mod('C21','VIB VIBAC',[1826,289,1824,341],note='实物 6C3，位于旋律板 IC2 与速度推子之间。')
mod('R20','VIBAC G',[1851,324,1852,416],note='图2A 6R6，B 图旋律板 0.047 µF 旁的 10 kΩ。')
for ref in ['C21','R20']:
 parts[ref].update(board='M',block=parts['IC2']['block'])
mod('R91','VIBAC MB')
mod('W1','RINPUT MELODY G',[934,92,899,125,933,430],note='图 B 上侧外焊片接右功放输入电容，下侧外焊片接地。图 A 滑臂接主旋律线，暂取内侧上焊片，实物线头和滑臂落点待核。')
parts['W1']['terminalLands']=[[54,42],[42,51],[54,42]]
parts['W1']['unverifiedPads']=[]
mod('CR1','RIN RINPUT')
mod('W2','LV MIXAC G',[1250,92,1230,392,1265,432],note='图 B 上端经 750 Ω 到左功放输入，内侧下焊片通混音母线。焊片中心估位，滑臂顺序待实测。')
mod('C104',p=[464,421,418,420],note='图 B 0.047 µF 右端接 C103 输出与 W2，左端入地母线。')
mod('W4',p=[1602,94,1566,127,1604,431],note='图 B 外侧上焊片通 2.2 kΩ，内侧上焊片接 4.7 µF 弹拨输出。焊片中心估位。')
for ref in ['W2','W4']:
 parts[ref].update(terminalLands=[[54,42],[42,51],[54,42]],unverifiedPads=[])
mod('R104','MIX MICAC')
mod('IC3','S5 S1 S0 S2 S6 S7 S3 G S8 S4 S9 NC12 G CLK3 RESET V9',
    sum(([1637,134+i*19] for i in range(8)),[])+sum(([1581,134+i*19] for i in reversed(range(8))),[]))
mod('R90','CYM NG')
mod('R81','CYM NZ')
# Two subassemblies share functional nets only through these links.
wires=[]
def wire(n,c,color,m,r,ref,confidence):
 wires.append(dict(net=n,color=color,label=c,M=m,R=r,ref=ref,confidence=confidence))
wire('G','黑','#30323c',[2015,183],[2336,235],15,'宽地线，候选')
wire('V9','红','#fd414b',[778,84],[188,431],22,'B 标 9V，线色推断')
wire('V8','紫','#b480f2',[266,79],[242,431],21,'B 标 8V，线色推断')
wire('DRUM','白远','#faf6e8',[161,97],[2040,250],21,'B 标 K2 鼓，线色推断')
wire('CYM','绿1','#45cb78',[630,83],[2040,275],30,'B 标镲，线色推断')
wire('CHBUS','粉','#fc86b3',[264,238],[916,356],29,'和弦送混音，线色推断')
wire('MELODY','绿2','#97ae56',[899,125],[224,431],23,'主旋律，线色推断')
wire('PLUCK','蓝','#439dff',[1335,126],[206,431],31,'B 标 K4 弹拨乐，线色推断')
wire('TEMPO','黄','#ffce47',[1843,209],[150,432],27,'B 标节奏速度，线色推断')
wire('VIB','白近','#c9e6ee',[1845,241],[134,437],28,'B 标颤音，线色推断')
# Additional drawing controls and connectors.
for key,p in parts.items():
 assert len(p['pads'])==len(p['nets']),key
 p['placement']='外设示意' if p['board']=='X' else 'B 图人工定位，管脚顺序待核'
 if key in 'R13 R14 R15 C13 C23 R47 R48 R49 R51 R52 R54 R73 R74 R75 R76 R89 R90 R104 C71 C72 C73 C83 C84 C85 C101 C103 C45 C48 C62 R65 LR1 LR4 LC2 LC3 RC3 W1 W2 W3 W4 W5 K1 K2 K3 K4 D52 CT0 CT1 CT2 CT3 RT0 RT1 RT2 RT3'.split():
  p['placement']='估位，待核'
mod('CL1','LIN LINPUT')
mod('R96','MA LINPUT')
mod('R97','LINPUT LV',[1141,162,1143,90],note='图 B 中靠近左路 10 µF 的 750 Ω，接 W2 与输入耦合电容。')
parts['CL2'].update(origin=[1138,151],placement='图 A 并联支路，借用 RL1 两端焊盘，位置示意',
 note='图 B 左功放 51 kΩ 旁未画独立 2200 pF 焊位。实物照片未见该件。模型按 A 跨接 RL1，装配状态待核。')
parts['CR2'].update(placement='图 B 右路 2200 pF 孔位，照片可见空孔',
 note='实物 10C5。《节奏板-正面左侧》及《节奏板-正面右侧》可见 51 kΩ 旁两个空孔。图 A 和 B 均标 2200 pF。')
for side in ['L','R']:
 parts['C'+side+'1']['note']='图 B 中靠近推子的 10 µF 输入耦合电容，正端接首级基极。'
 parts['C'+side+'3']['note']='图 B 中靠近扬声器端子的 100 µF 输出耦合电容，正端接扬声器。'
 parts['R'+side+'4']['note']='750 Ω，接 9013 基极和扬声器端。'
mod('Q45','CE CG2 G')
mod('R49','CHORD CG2')
# B3 crop origin is (1240,0). Number branches by IC3 output, not by row.
def rhythmPads(ref,x,y,u,v,reason):
 mod(ref,p=[1240+x,y,1240+u,v],note=reason)
 parts[ref]['placement']='图 B 节奏板局部追线，实物版孔位待核'
for j,(pin,cap,res,dio) in enumerate([
 (2,(490,140,518,140),(574,137,573,39),(572,165,680,168)),
 (4,(432,194,462,194),(460,153,461,75),(571,219,682,222)),
 (5,(490,211,518,211),(534,212,538,117),(532,251,644,253)),
 (7,(435,247,459,247),(477,247,480,170),(532,290,646,289))]):
 for prefix,xy in [('CT',cap),('RT',res),('DT',dio)]:
  rhythmPads(prefix+str(j),*xy,f'IC3 第 {pin} 脚触发支路。图 B 的 2.2 µF、10 kΩ、2CK44 按铜箔相连，负端经电阻回地。')
rhythmPads('D51',364,282,359,378,'IC3 第 10 脚经弯折铜箔至二极管上端，下端接重拍总线。')
rhythmPads('D52',421,172,419,342,'IC3 第 3 脚经二极管送重拍，与 D51 共阴极。')
rhythmPads('R52',419,362,417,462,'重拍总线的 10 kΩ 下拉。')
rhythmPads('R55',695,167,699,38,'四只触发二极管的共阴极经 10 kΩ 至上缘地线。')
rhythmPads('R56',718,258,719,178,'从 DT3 阴极引出至指示灯驱动，管脚待核。')
rhythmPads('C53',359,398,357,436,'图 A 重拍耦合电容。图 B 两孔间只见细线，按 DOWN 与 3 kΩ 上端的位置推定，实物装配待核。')
parts['C53']['placement']='图 B 候选孔位，不确定装配'
rhythmPads('R49',253,343,254,420,'图 B 的 10 kΩ，下端通 Q45 基极。上端引至 K2，开关两联对应关系待核。')
mod('K2',p=[1779,341,1818,341,1735,341,1779,375,1818,375,1735,375],
 note='图 B 中间两片为公共端，按图 A 功能编号。图 B 鼓、镲标字及和弦引线与图 A 的两联对应关系待核，暂不据此交换电路。')
parts['K2']['lands']=[[23,25]]*6
parts['K2']['contacts']=[[0,1,[0]],[0,2,[1]],[3,4,[0]],[3,5,[1]]]
parts['K3']['contacts']=[[6,j,[j]] for j in range(6)]+[[7,9,[0]],[7,8,[1,2]]]
mod('K3',p=[1347,286,1292,286,1228,286,1154,286,1068,285,994,285,1180,257,1292,227,1255,197,1367,197],
 note='图 B 下排两长两短，前两档共 S8，中两档共 S4。上联第 1 档抑制 S2、第 2、3 档抑制 S1 依图 A，跨接线至开关的铜箔仍待核。')
parts['K3']['lands']=[[72,22],[37,22],[112,22],[37,22],[37,22],[37,22],[410,22],[186,22],[112,22],[36,22]]
parts['K3']['detents']=[1367,1292,1218,1144,1068,994]
rhythmPads('R51',321,152,247,152,'IC3 第 15 脚复位下拉。图 A 标 51 kΩ，图 B 该横装件附近可见 10K，保留 A 标值待复核。')
mod('R42','V8 HC',note='5R1 给 22 µF 充电，跨过分频信号线。')
mod('C45','F2 GD',note='图2A 的 5C9 由 IC1 第 13 脚驱动。')
mod('R47','F2 CB')
mod('D41','HB GQ',note='与 D44 共阴极接 Q43 集电极，交叉处不接地。')
mod('C101','MIX G',note='图 A 中接前置放大器基极，位于 620 kΩ 的混音侧。')
parts['C413']=dict(id='C413',value='4.7u',block='单指和弦',board='R',
   nets=['CC','CHBUS'],pads=[[967,332],[933,356]],at=[1408,1225],
   placement='B 图和弦输出右侧的斜置 4.7 µF',
 note='图2A 和主板正面右侧特写均标 5C13、4.7 µF。由 Q44 集电极耦合至和弦总线，图 A 该段未印电容。')
external=[]
# Rear face of photo 24 in 1120px reference frame. R points measured relative
# to the trimmer corner in photos 21/27/28/31. Diagram terminals remain separate.
rear={
 '黑':(196,467,2410,439,1090),'红':(561,554,10,480,455),
 '紫':(920,540,51,451,125),'白远':(955,562,31,458,75),
 '绿1':(902,467,297,167,170),'粉':(789,580,66,255,930),
 '绿2':(598,570,67,416,305),'蓝':(422,572,78,376,935),
 '黄':(232,535,83,445,460),'白近':(224,520,136,439,770)}
def melody_rear(x,y):
 return [round((1024-x)*2050/873),round((y-410+(x-151)*.017)*510/197)]
for w in wires:
 x,y,u,v,h=rear[w['label']]
 w.update(diagramM=w['M'],diagramR=w['R'],M=melody_rear(x,y),R=[u,v],bend=h,face='焊接面')
 w['confidence']='照片落点估计 · 电气功能待核'
 if w['net'] in ('TEMPO','VIB'):
  yellow=w['net']=='TEMPO'
  w['observations']=[
   dict(file='节奏板-黄线.png',frame=[533,400],M=[304,270] if yellow else [309,253],R=[156,166] if yellow else None),
   dict(file='节奏白线.png',frame=[534,400],M=[333,211] if yellow else [337,193],R=[203,254] if yellow else [173,250])]
  w['confidence']='照片 27、28 互证线色与旋律板焊点排位。'+('黄线靠 IC2 第 6 脚一排。' if yellow else '白线靠 IC2 第 8 脚一排。')+'节奏板与 B 图不同版，功能按图推定，未测通断。'
def lead(id,i,board,x,y,c):
 p=parts[id]
 external.append(dict(net=p['nets'][i],source=id,pin=i+1,X=p['pads'][i],board=board,end=[x,y],color=c))
lead('SP1',0,'M',778,84,'#ac693a')
lead('SP1',1,'M',706,107,'#e991a7')
lead('SP2',0,'M',1035,154,'#b17547')
lead('SP2',1,'M',1034,94,'#f499bf')
lead('J1',0,'M',678,101,'#ffffff')
lead('J1',1,'M',2015,183,'#282832')
lead('B1',0,'R',2334,258,'#f64841')
lead('B1',1,'R',2336,235,'#222329')
lead('T1',0,'R',2420,247,'#568def')
lead('T1',1,'R',2421,267,'#568def')
lead('RK1',0,'R',2052,54,'#cdad70')
lead('SK37',1,'R',2052,76,'#505256')
lead('J2',1,'M',706,107,'#e997ae')
lead('J3',1,'M',1034,94,'#db839a')
lead('RJ1',0,'M',778,84,'#dc8246')
lead('RJ2',0,'M',1035,154,'#dc8246')
for a in external:a['note']='外设逻辑连接，端点及线色待实测'
# Native pixels on the solder side. Keep drawing endpoints for foil references.
for a in external:
 if a['source']!='SP1':continue
 pink=a['pin']==1
 px=[1843,1446] if pink else [1760,1419]
 a.update(photoEnd=melody_rear(*(v*1120/2778 for v in px)),
          photoColor='#d82a7b' if pink else '#863d30',
          observations=[
           dict(file='节奏板-背面.png',frame=[2778,2084],pad=px),
           dict(file='SPK粉红.png',frame=[2181,1636],pad=[675,926] if pink else [529,952],
                terminal=[1716,1111] if pink else [1127,1410]),
           dict(file='SPK右侧棕色.png',frame=[960,720],pad=[704,397] if pink else [634,381]),
           dict(file='SPK粉色线.png',frame=[960,720],pad=[560,362] if pink else [505,352])],
          note=('深粉线接红点端，板边横箔经推子旁折线到红线，推定 V9。' if pink else
                '棕线接无红点端，纵箔旁有黑笔记号，推定 RSP。另见浅粉线和套管电阻，远端待核。')+'线色与孔位据照片，网络未测通断。')
def from_photo24(pt):
 return melody_rear(*(v*1120/2778 for v in pt))
ends=[[1865,1445],[1976,1446]]
parts['R11']['rearMount']=dict(
 file='节奏板-背面.png',frame=[2778,2084],rearPixels=ends,
 pads=list(map(from_photo24,ends)),origin=from_photo24([1930,1490]),
 check=dict(file='节奏板-背面右侧.png',frame=[2778,2084],rearPixels=[[1460,1525],[1639,1530]]),
 bodyLength=56,depth=31,tolerancePct=5,
 note='四推子旋律板背装，绿棕黑金读作 51 Ω ±5%。靠深粉线端与板边电源箔连锡，另一端靠浅粉线，V8 待核。按 R11 候选定位，离板高度估算。')
for k,v in {'W3':[1935,270],'W2':[1200,270],'W4':[1555,270],'W1':[885,270],'K3':[1260,244],'K4':[434,244],'K2':[1784,352],'K1':[2238,358]}.items():
 parts[k]['origin']=[1180,242] if k=='K3' else v
model=dict(parts=parts,wires=wires,external=external)
model['ampOmissions']={'drawing':[],'right':['CR2'],'both':['CR2','CL2']}
if __name__=='__main__':
 print('Run python schematic.py to regenerate the complete CAD assembly.')
 print(len(parts),sum(len(a['nets']) for a in parts.values()))

