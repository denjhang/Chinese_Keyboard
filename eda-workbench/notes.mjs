export const notes={
'Jiaying SDQ-1':[
 [[105,-685,'外接 6 V，中心负、外套正。插入插头后断开电池正极。'],[510,-685,'1D1 至 1D4 串联产生 VREG。更换管型后复测基准电压。']],
 [[550,-744,'按下琴键后，KEY_BUS 接入阻链抽头。TAP10、TAP20 接下一行。']],
 [[60,-690,'BG1、BG2 交替导通，低频信号经 VBIAS 改变主振荡频率。'],[60,-665,'1C1、1C2 与基极偏置电阻共同决定颤音速率。']],
 [[60,-690,'1RW1 调节键盘支路，1RW2 调节 TRIM 支路。两只微调电位器均将滑臂 2 与 1 脚短接。'],[60,-665,'BG3、BG4 交叉耦合，BG4 集电极的 OSC_OUT 送入分频级。']],
 [[450,-744,'两级经 DIV_LINK 级联。1C6、1C9、1C10 为估值，需核对实物。']],
 [[60,-690,'K1 选择 TONE_A 或 TONE_B。W1 的 2 脚为音量滑臂，信号经 1R22 进入 BG9。'],[60,-665,'扬声器另一端接 VCC，1C13 正极接扬声器侧，负极接 BG10、BG11 的公共发射极。']]
],
'Jiaying JDQ-33':[
 [[110,-650,'D2 选用 MMSZ5238B，标称 8.7 V。'],[110,-625,'原模型设为 8.65 V，需在实际负载下复测 VREG。'],[690,-650,'D2_3 选用 HZ7A3。'],[690,-625,'R_REG 供节奏电路使用。']],
 [[80,-677,'Q3、Q4 原图为 3DG201，暂选 S9014。RW1、RW2 均为 10k，滑臂接 1 脚。上电后复核起振与音高。']]
]}
export function annotate(doc){
 for(const [i,list] of notes[doc.title].entries()){
  const page=doc.schematics[i]
  for(const [j,[x,y,text]] of list.entries()){
   const id='gge'+(900000+i*10+j)
   if(!page.dataStr.shape.some(s=>s.includes('~'+id+'~')))page.dataStr.shape.push(['T','L',x,y,0,'#405972','Microsoft YaHei','9pt','','','','comment',text,1,'start',id,0,''].join('~'))
  }
 }
 return doc
}
