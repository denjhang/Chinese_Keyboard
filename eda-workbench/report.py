"""Publish local model notes and pin inventories without exposing private project data."""
from check import root,load
import csv
from collections import Counter
remarks={
'JDQ33':"""依据 [联合网表](../whole.cir) 和 [联合复核记录](../WHOLE.md)。原网表 284 个器件语句中，音量和节奏音量的各两段等效电阻分别合并为一个三端电位器，得到 282 个图纸元件。导通电阻和高阻断开的琴键、节拍、音色选择接点还原成开关。参考器件名沿用联合网表，内部固定开关状态见原始网表。6.9k、6.1 Ω 和 10.1 nF 分别按 6.8k、6.2r 和 10n 标注。电位器标称值按可覆盖模型工作点的规格估计。

**整机复核仍未通过。** 项目给出的二、三级分频尚未恢复，节拍联动和声路未通过实物复核。不要把逐脚接线检查当作该问题已解决。""",
'KDD3786':"""依据 [实物重建资料](../KDD3786.json)、[端子清单](../pins.csv) 和 [键阻推算值](../ladder.json)。保留模型的 283 个位号。RK1 至 RK37 按目标累计阻值依次选取 E96 标称值，属于暂定值。SK 触点为无极性开关，翻转绘图后保持原网络语义。IC、档位开关、接口和变压器的端子方框按模型顺序编号。模型只提供了 T1 的两个次级端子。此处不含市电侧设计。

单端网络 NC4、NC5、NC6、NC12 及 S5、S7、S9 与模型一致，暂未补接。芯片脚序、选择开关内部联动、左右功放封装和键阻仍需逐一核对。""",
'JDQ49':"""依据 [五组声路](../ACTIVE.md)、[分组表](../model.js)、每个键的 active 网表及低频振荡网表。键阻由分组内各键的等效定时电阻反推，在 E96 系列中按各抽头累计值选择。采用 5 组共 49 个触点。按键编号从最低键 S1 到最高键 S49。""",
'JDQ49A':"""依据 [键盘分组与跨接阻值](../board.py)、[模型说明](../ACCEPTANCE.md)、各键 active 网表、低频振荡、K6 和打击声网表。采用 4 组 49 个触点，保留多段串联跨接。微调按 5k 电位器绘制，模型工作点分别为 3.9k、4.1k、3k 和 4.1k。节奏采用 K6-0 的矩阵，K6 闭合连接 t14 与 t15。触发到打击声及混音级的连接是待核假设，未逐档复现 K6 的其他触点。"""
}
for folder in remarks:
    d=root/folder/'eda';m=load(d/'modules.json');audit=load(d/'audit.json')
    title=m['title'];path=title.replace(' ','-')+'.json'
    lines=['# '+title,'',f'[标准版原理图]({path}) · [按模块整理的连接表](modules.json) · [逐网检查](audit.json) · [器件表](components.csv)','',
      f"本地模型重建，共 {len(audit['pages'])} 页，{audit['parts']} 个元件，{audit['pins']} 个端子，{audit['nets']} 个网络。",'',remarks[folder],'']
    if folder.startswith('JDQ49'):
        lines+=['模型中的四套隔离测量功放合为一套，音量电位器还原为 10k。5 V 供电以 PS1 接口表示。各组的输出经假设的 100k 混音电阻接四条总线，档位按独立触点表示。颤音保留独立测试支路。混音、功放偏置和颤音耦合均需用原图确认。旧模型的 196 种工况不能代表这份合并图已经通过仿真。','']
    lines+=['## 页签与图元','','| 页名 | 元件 | 线段 | 节点 | 端口 |','| --- | ---: | ---: | ---: | ---: |']
    for s in audit['pages']:
        lines.append('| {page} | {parts} | {wires} | {junctions} | {ports} |'.format(**s))
    lines+=['','## 验收边界','','程序从标准版 JSON 重建引脚、导线、节点和标签，逐脚检查与归一化连接表的对应关系，核对位号、数值、重复标识、端点和原生图框。图纸的网络数量按模型名称合并。电阻和电容采用常用库模板，特殊符号复用已核验几何或按端子绘制。封装、极性和开关机械联动未通过实物验收。仅作研究与原图复核使用。','']
    if folder=='JDQ33':
        lines+=['## 图面复核','','01 Power 按输入滤波、两路稳压依次排布，VCC 与 GND 共用母线。02 Oscillator 对称布置 Q3 与 Q4，交叉反馈在本页直接连线。两页端口分别从 18 个和 23 个减至 4 个和 5 个。其他页仍属本地草稿，逐页确认支路和信号走向后再用于在线工程。','']
    (d/'README.md').write_text('\n'.join(lines),encoding='utf8')
    with (d/'components.csv').open('w',encoding='utf-8-sig',newline='') as f:
        w=csv.writer(f);w.writerow(['Module','Ref','Kind','Value','Nets'])
        for name,parts in m['modules'].items():
            for p in parts:w.writerow([name,p['ref'],p['kind'],p['value'],' / '.join(p['nets'])])
