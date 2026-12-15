def enrich(model):
 import json
 from pathlib import Path
 ladder=json.loads(Path('ladder.json').read_text(encoding='utf8'))
 parts=model['parts']
 model['feedback2A']={
  'candidate':dict(source='仅以 SK21 录音推定 161.2 Hz，按十二平均律反推，未实测。48 kHz，按下后 19–239 ms。',ohms=[r['ohm'] for r in json.loads(Path('analysis/keys-2A-candidate.json').read_text())['rows']]),
  'source':'《原理图拍照版本》3R6、3R7、3R8 与《主板正面右侧》丝印。R13 保持 16 kΩ 偏置估值。3R11 按实物丝印 10 kΩ，纸图为 51 kΩ。',
  'branches':[
   dict(id='R16',ref='3R11',nets=['OSC','CLK1'],ohm=10000),
   dict(id='R17',ref='3R6',nets=['OSC','MID3'],ohm=510),
   dict(id='R18',ref='3R7',nets=['MID3','G'],ohm=510),
   dict(id='R3R8',ref='3R8',nets=['MID3','DIV'],ohm=10000)]}
 parts['C23']['placement']='B 图 R32、R33 公共端上方，实物容量待测'
 parts['C91'].update(note='9C1。原理图 A 为 1 µF，PCB 图 B 与《3DG57V特写》丝印为 0.5 µF。默认按 A，未测实装容量。改值后重新启动电路试听或重新计算录制。',variants=[
  dict(label='原理图 A',value='1u',F=1e-6),dict(label='PCB 与实物丝印',value='0.5u',F=5e-7)])
 parts['Q91'].update(marking='3DG57V',note='R91 与 R92 之间的三极管。《3DG57V特写》可见管身 3DG57V，板上印 3DG201。保留原理图型号，尚无该管实测参数。')
 parts['Q92']['note']='9BG2。板上印 3DG201。《3DG57V特写》中管身角度倾斜，尚未确认实装型号。BF 90 为估值。可在 Organ 左功放实验中对照 BF 55，详见 README。'
 parts['R94']['note']='对应旋律板 9R3，图 A 标 30 kΩ。《节奏板-正面右侧》可见橙黑橙色环，阻值待实测。'
 parts['R93']['note']='板上位号 9R4。《3DG57V特写》中色环紫绿红金，7.5 kΩ ±5%。'
 parts['R92']['note']='实物丝印 75K，跨接 9C1 正极与 Q92 基极。'
 parts['IC1']['note']=parts['IC1']['note'].split('实拍版')[0]+'实拍版按定位点与铜箔重排，背面右列自上而下 1–8，左列自下而上 9–16。5、6 脚焊接状态待核。'
 model['jumpers']=[]
 # Native 2778 x 2084 image coordinates. Fit local DIP pitch and skew.
 def route(chip,points,colour='#48794c'):
  a=chip==1
  ox,oy=(680,630) if a else (1020,630)
  cx,cy,px,py,scale,skew=(549,275,852,214,.72,.07) if a else (651,475,1609,200,.64,.01)
  xyz=[[round(px-(x-cx+skew*(y-cy))*scale,1),round(py-(y-cy)*scale,1),z] for x,y,z in points]
  model['jumpers'].append(dict(id='JP'+str(len(model['jumpers'])+1),board='R',face='front',ref='主板正面右侧.png' if a else '主板-正面左侧.png',other=['两板正面一览.png','主板正面.png','主板背面左侧 (2).png' if a else '主板背面右侧.png'],pixels=[[x+ox,y+oy] for x,y,z in points],points=xyz,bare=colour=='#bbb8a5',color=colour,confidence='多视角几何配准，网络待测通'))
 route(1,[(421,165,6),(430,175,28),(498,219,58),(576,232,61),(639,201,38),(650,164,6)])
 route(1,[(645,265,6),(626,259,24),(565,273,45),(494,335,46),(505,426,29),(553,473,23),(598,486,6)])
 route(1,[(600,205,6),(591,215,33),(526,298,52),(550,414,38),(621,512,19),(631,524,6)])
 route(1,[(223,424,6),(245,420,15),(335,426,19),(403,403,17),(525,422,17),(579,430,6)])
 route(3,[(674,72,6),(688,83,17),(699,156,16),(667,327,6)],'#282625')
 route(3,[(726,101,6),(708,107,23),(689,207,29),(705,334,26),(750,451,6)])
 route(3,[(754,174,6),(734,179,22),(720,262,19),(732,374,6)])
 route(3,[(417,213,6),(427,237,23),(455,380,31),(400,593,6)])
 route(3,[(363,332,6),(365,361,16),(362,595,15),(347,636,6)])
 route(3,[(813,76,5),(816,87,12),(818,172,11),(811,188,5)],'#bbb8a5')
 for i,p in parts.items():
  v=p['value'];t=i[0];d={'source':'工程估计，未逐件实测'}
  if t in 'RCW':
   if v=='待测':
    k=int(i[2:]);x=ladder[k-1]['ohm']
    d['source']='阻值由主振荡电路反推，未实测。以视频 4:10 的 E 键 F1 约 161.2 Hz 为参考，按十二平均律估算。'
   else:
    unit={'k':1e3,'M':1e6,'p':1e-12,'n':1e-9,'u':1e-6}
    x=float(v[:-1])*unit[v[-1]] if v[-1] in unit else float(v)
    d['source']='标值沿用网表，寄生参数为估计'
   if t=='C':d.update(F=x,ESR=1 if v.endswith('u') else .05)
   else:d.update(ohm=x)
  elif t=='Q':d.update(Is=1e-14 if v=='3DG201' else 3e-14,BF=90 if v=='3DG201' else 120,BR=3,Cbe=20e-12,Cbc=5e-12)
  elif t in 'DL':d.update(Is=1e-18 if t=='L' else 2e-10,N=2 if t=='L' else 1.6,BV={'D05':9.7,'D11':5.6,'D81':6.2}.get(i,100))
  elif t=='I':d.update(Rout=360,Cout=15e-12,threshold=.5,source='功能按 CMOS 手册，驱动阻抗、阈值、负载电容估计')
  elif i.startswith('SP'):
   d.update(ohm=8,Re=6.6,Le=0.00015,Bl=2.1,Mms=0.002,Cms=0.00032,Rms=1.2,Sd=0.0045,Vb=0.002,
            source='原理图和《音响》铭牌 8 Ω、0.5 W。直流电阻 Re、音圈电感 Le、力因数 Bl、振动质量 Mms、顺性 Cms、机械阻尼 Rms、有效面积 Sd、单元等效箱容 Vb 均为估值。')
   p['note']='电动式扬声器。ohm 仅用于电阻基准。机电参数采用 SI 单位，箱容以立方米计。两只单元暂用相同初值，未测实机阻抗曲线。'
  elif t in 'KS':d.update(Ron=.2,Roff=1e10)
  elif t=='B':d.update(V=9,ohm=.6)
  elif t=='T':d.update(Vrms=12,Hz=50,ohm=6)
  elif t=='J':d.update(ohm=1e9)
  else:raise ValueError(i)
  if i=='IC1':
   d.update(cpDelay=47.8e-9,edgeRamp=10e-9,Cin=7e-12,
            source='双四位同步计数。HEF4520B Rev.9 表 7，同系列空载典型延迟由 5 V 和 10 V 线性插至 9 V。边沿斜坡、阈值、输入及输出寄生、驱动电阻为估值。非实机测量。')
  if i=='Q91':d['source']='管身 3DG57V，沿用通用 NPN 估值，未测增益和结电容'
  if i=='Q43':
   d.update(BVEBO=0,IBEref=1e-5,VEscale=.05)
   d['source']+=' BVEBO 为零时关闭反向基射支路。IBEref、VEscale 为实验估值。'
  if i in [f'R{k}' for k in range(22,32)]:
   pos=int(i[1:])-22
   x=[1445,1495,1554,1600,1675,1726,1788,2075,2199,2151][pos]
   mark='4R'+str(pos+1)
   printed=['10k','20k','6.2k','15k','20k','15k','3k','6.2k','8.2k','3k'][pos]
   assert printed==p['value'],(i,printed,p['value'])
   p['silkEvidence']=dict(photo='主板正面右侧.png',center=[x,790],mark=mark,value=printed,verifiedPads=False)
   d['source']=f'图 A 标值与《主板正面右侧》{mark} 丝印 {p["value"]} 相符。未实测阻值。'
   p['note']=(p.get('note','')+' '+d['source']).strip()
   if i in ('R26','R27'):
    p['note']+=' 实物背面与图 B 的 4R5、4R6 排列相反。实拍版按铜箔单独定位，未测通断。'
  p['params']=d

