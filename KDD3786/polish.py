from pathlib import Path
def update(f,a,b):
 p=Path(f);s=p.read_text(encoding='utf8');assert a in s,a;p.write_text(s.replace(a,b),encoding='utf8')
update('bench.js',' const point=p=>view===0?', """ const mounted=p=>flip||!p.photoOffset?p:{...p,pads:p.pads.map(([x,y])=>[x+p.photoOffset[0],y+p.photoOffset[1]])}
 const point=p=>view===0?""")
update('bench.js','pos(p.board,center(p))','pos(p.board,center(mounted(p)))')
update('bench.js','for(let p of parts.filter(a=>a.board===s)){','for(let original of parts.filter(a=>a.board===s)){let p=mounted(original)')
update('bench.js','hl=current===p','hl=current===original')
update('bench.js','shape(current);out+=','shape(mounted(current));out+=')
update('bench.js',"CAD.jumpers.map(j=>'<g><title>'","CAD.jumpers.map(j=>'<g data-id=\"'+(j.ref.includes('右侧')?'IC1':'IC3')+'\"><title>'")
update('bench.js',"if(view===1)for(let a of CAD.external)", """if(view===1){
 for(const j of CAD.jumpers)for(let pt of [j.points[0],j.points.at(-1)]){
 const [x,y]=pos('R',pt)
 out+='<g><title>'+j.id+' · 实物版落点</title>'+circle(x,y,8,'#a4bac3')+circle(x,y,3,'#20373e')+'</g>'
 }
 }
 if(view===1)for(let a of CAD.external)""")
update('bench.js',"if(!flip&&!hidden)return CAD.jumpers","if(!flip&&!hidden)return CAD.jumpers")
update('bench.js',"(flip?'焊接面 · ':'元件面 · ')","(flip?'焊接面 · B 图铜箔 / 实物跨线落点 · ':'元件面 · IC1 实物位置 · ')")
update('assembly3d.js','o.name=j.id;o.userData.front=true','o.name=j.id;o.userData.front=true;o.userData.chip=j.ref.includes("右侧")?"IC1":"IC3";pickable.push(o)')
update('assembly3d.js','if(a.net)selectNet(a.net)','if(a.front)choose(a.chip);else if(a.net)selectNet(a.net)')
update('assembly3d.js','selected=p;signal=n;hide=hidden','selected=p;signal=n;hide=hidden\n jumpers.forEach(o=>o.material.emissive.set(p.id===o.userData.chip?0x18442d:0))')
update('assembly3d.js','cyl(p.pads[0][0]+positions[p.board][0]-x>0?w*.32:-w*.32,33,-h*.34','cyl(id==="IC1"||id==="IC3"?w*.32:-w*.32,33,h*.34')
update('index.html','PCB 使用纸图位置，3D 中 IC1 依据实物移至两推子之间','PCB 元件面和 3D 中 IC1 依据实物移至两推子之间')
update('index.html','绿色正面短跨线','正面短跨线')
update('verify-model.cjs','let page=network(parts,p,p.nets[0])',"""let sheet=network(parts,p,p.nets[0],true)
 assert(sheet.focus.every(Number.isFinite)&&sheet.svg.includes('#09151f')&&!sheet.svg.includes('NaN'))
 let page=network(parts,p,p.nets[0])""")
update('README.md','原理图总图使用纸本 A 的矢量轮廓和位号锚点，节点电路视图直接从元件端子表绘制。','原理图和节点电路均从元件端子表生成深色 SVG。前者按功能模块分组，后者按网络追踪。')
update('README.md','## 再生成与检查','''## 实物短跨线

jumpers.csv 保留原照片的像素坐标，原点为左上角。3D 使用芯片中心和引脚间距进行局部配准。JP1–4 在 4520 周围，JP5–10 在 4017 周围。主板正面、两板正面一览用于核对线序，主板背面左右特写用于核对相邻焊点。JP5 黑线、JP6 和 JP7 绿线彼此贴近。JP10 是裸线。弧高为拟合值。原图可在实物与图纸目录核查，工作台点跨线可定位附近芯片。

纸质 B 图的 4520 在板端，实机在两横推子之间。器件面和三维装配采用实机位置，铜箔和 pins.csv 仍用纸图坐标，跨线与铜箔不可直接判为导通。跨线不额外短接逻辑网表。

## 器件瞬态分析

单独的 Web Worker 计算节点电压与 27 只三极管的导电电流。使用后向欧拉、结电压步长限制和不收敛时的时间步细分。仿真从直流工作点开始，默认接电池，外接插孔按高阻处理。输出 CSV 按 48 kHz 采样。短时计算不代表节奏周期或振荡频率已经校准。实时演奏仍用独立声音引擎。

IC1 只实现板上使能恒高、复位接地的用法。IC3 的时钟禁止端接地。逻辑更新在采样边界发生，阻抗和电容均是模型估计。参考 [CD4520B](https://www.ti.com/lit/ds/symlink/cd4520b.pdf)、[CD4017B](https://www.ti.com/product/CD4017B)、[MC14069UB](https://www.onsemi.com/download/data-sheet/pdf/mc14069ub-d.pdf)。

## 再生成与检查''')
update('README.md','node export-glb.cjs 导出装配。','node test-transient.cjs 检查自由运行和外部激励。node export-glb.cjs 导出装配。python package_model.py 打包。')

