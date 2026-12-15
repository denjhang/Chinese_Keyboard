"""Build a checked, human-readable module index from a local plan or saved page captures."""
from pathlib import Path
from collections import defaultdict,Counter
import json,sys,subprocess,hashlib,re
base=Path(__file__).resolve().parent
def load(p):return json.loads((base/p).read_text(encoding='utf8'))
def require(value,message):
    if not value: raise ValueError(message)
live=sys.argv[1:]==['--readback']
project=load('Jiaying-SDQ-1-library.json')
if live:
    captures=[load('readback/%d.json'%i) for i in range(1,7)]
    require([s['title'] for s in captures]==[s['title'] for s in project['schematics']],'Unexpected titles')
    uuids=[s['dataStr']['head']['uuid'] for s in captures]
    require(len(set(uuids))==6 and all(re.fullmatch('[0-9a-f]{32}',k) for k in uuids),'Bad identities')
    require(uuids[0]==project['schematics'][0]['dataStr']['head']['uuid'],'Wrong original')
    project['schematics']=captures
    candidate=base/'readback/combined.json'
    candidate.write_text(json.dumps(project,ensure_ascii=False,indent=2),encoding='utf8')
else:
    candidate=base/'Jiaying-SDQ-1-library.json'
audit=json.loads(subprocess.check_output([sys.executable,'-B',str(base/'verify_modules.py'),str(candidate)]))
labels=audit['labels']
roles=[
    'K2 控制电源。插座 J 的常闭触点连接 BT1，1R10 和 1D1 至 1D4 形成 VREG。1R9 与 1C5 并联在 VREG 和 VBIAS 之间。',
    '按键把 KEY_BUS 接到不同的阻链抽头。S29 位于 PITCH 端，S1 位于另一端。TAP10 和 TAP20 将三行电阻串成连续的链。',
    'BG1 和 BG2 构成低频振荡级。它与主振荡级共用 VBIAS，颤音耦合经偏置支路完成。',
    '1RW1 接键盘公共线，1RW2 接 TRIM。PITCH 通过 1R6 进入定时网络。BG3、BG4 组成主振荡级，从 BG4 集电极送出 OSC_OUT。',
    'OSC_OUT 经 1C6 接入 BG5、BG6。BG6 集电极的 DIV_LINK 经 1C9 送到 BG7、BG8。BG5 和 BG8 的集电极分别引出 TONE_A、TONE_B。',
    'K1 选择两路音色之一，经 1R21、W1、1R22 到 BG9。BG10、BG11 的公共发射极经 1C13 连接扬声器 Y。']
out=['# Jiaying SDQ-1','',('数据来自六页编辑器回读。' if live else '数据来自本地六页方案，尚未用于确认在线保存。')+' 图框不计入元件数。', '',
    '[设计原则](../../../SDQ-1/DESIGN.md) · [操作技巧与估值依据](../../../SDQ-1/LCEDA.md)','','## 整机信号通路','',
    '键盘阻链决定主振荡级的定时条件，颤音级通过偏置支路影响主振荡。主振荡输出进入两级分频，音色开关从两处分频信号中选取一路，经音量调节和放大后驱动扬声器。','']
def key(s):return [int(x) if x.isdigit() else x for x in re.split(r'(\d+)',s)]
for page,stats,desc in zip(project['schematics'],audit['pages'],roles):
    title=page['title']
    shapes=page['dataStr']['shape']
    parts=defaultdict(list)
    for s in shapes:
        if not s.startswith('LIB~') or 'frame_title' in s:continue
        items=s.split('#@$')
        def field(t):return next(q.split('~')[12] for q in items if q.startswith('T~'+t+'~'))
        props=items[0].split('~')[3].split(chr(96))
        attrs=dict(zip(props[::2],props[1::2]))
        symbol=attrs.get('spiceSymbolName') or attrs.get('Manufacturer Part') or field('N')
        parts[symbol].append((field('P'),field('N')))
    out+=['## '+title,'',desc,'',f"{stats['parts']} 个元件，{stats['wires']} 段导线，{stats['junctions']} 个节点，{stats['ports']} 个电气端口。",'']
    if live:out+=['图纸 ID 为 `'+page['dataStr']['head']['uuid']+'`。','']
    out+=['| 符号 | 数量 | 位号与显示值 |','| --- | ---: | --- |']
    for name,entries in parts.items():
        values='、'.join(ref+' '+v for ref,v in sorted(entries,key=lambda pair:key(pair[0])))
        out.append(f'| {name} | {len(entries)} | {values} |')
    out+=['','| 标签 | 本页次数 | 对接子页 |','| --- | ---: | --- |']
    for name,pages in labels.items():
        if title in pages:
            others='、'.join(dict.fromkeys(p for p in pages if p!=title)) or '页内连接'
            out.append(f'| {name} | {pages.count(title)} | {others} |')
    out+=['']
out+=['## 网络完整性','','按同名电气端口合并后，116 个元件、248 个引脚、65 个网络与项目 SPICE 对照表一致。51 个端口采用 13 个名称。','',
    '| 电气标签 | 对照节点 | 端口数 | 页面数 |','| --- | --- | ---: | ---: |']
for name,net in audit['alias'].items():
    out.append(f'| {name} | {net} | {len(labels[name])} | {len(set(labels[name]))} |')
out+=['','## 更正和限制','','旧版单页图仅供比较。分页方案恢复原图框，保留单页尺寸。页签名称和标题栏分开核对。1R6、1C6、1C9、1C10 以及键阻链仍有估值。所有 116 个位号已经关联 60 种具体库件，见[选型与极性说明](../../../SDQ-1/eda/CATALOG.md)。原琴机械结构、插座极性与替代器件参数仍需实测。网络一致性不等于已通过 PCB 制造检查。','']
dest=base.parents[1]/'easyeda-standard-mcp/docs/projects/Jiaying SDQ-1.md'
dest.parent.mkdir(parents=True,exist_ok=True)
if live:
    target=base/'Jiaying-SDQ-1-readback.json'
    target.write_bytes(candidate.read_bytes())
    audit['sha256']=hashlib.sha256(target.read_bytes()).hexdigest()
    (base/'verified-modules.json').write_text(json.dumps(audit,indent=2),encoding='utf8')
elif (base/'Jiaying-SDQ-1-readback.json').exists():
    raise ValueError('Saved readback exists. Use --readback.')
dest.write_text('\n'.join(out),encoding='utf8')
print(dest,audit['netlist'])
