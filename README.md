# Chinese Keyboard · 国产电子琴电路研究

这里收录五款国产电子琴的电路重建、交互演奏网页、SPICE 网表和嘉立创 EDA 标准版原理图。实时演奏与参考仿真的差异记录在各型号的验收文档中。

## 本地试听

克隆整个仓库，保留各型号与共享引擎的相对位置。在仓库根目录启动本地服务。

```sh
python -m http.server 8080 --bind 127.0.0.1
```

在浏览器中打开 [SDQ-1](http://127.0.0.1:8080/SDQ-1/)、[JDQ-33](http://127.0.0.1:8080/JDQ33/)、[JDQ-49](http://127.0.0.1:8080/JDQ49/)、[JDQ-49A](http://127.0.0.1:8080/JDQ49A/) 或 [KDD3786](http://127.0.0.1:8080/KDD3786/)，点击琴键启动声音。实时改值与重新求解另见[电路工作台](engine/workbench.md)。

## 嘉立创 EDA 标准版

[设计约定](SDQ-1/DESIGN.md) · [操作记录](SDQ-1/LCEDA.md) · [MCP 发布版](https://github.com/denjhang/easyeda-standard-mcp/releases/tag/v0.2.0) · [可复用技能](https://github.com/denjhang/easyeda-standard-skill/releases/tag/v1.1.0)

| 工程 | 标准版文件 | 校验与边界 |
| --- | --- | --- |
| Jiaying SDQ-1 | [六页库件版](SDQ-1/eda/Jiaying-SDQ-1-public.json) | [选型说明](SDQ-1/eda/CATALOG.md) · [116 个位号的器件表](SDQ-1/eda/catalog.csv) |
| Jiaying JDQ-33 | [模型图](JDQ33/eda/Jiaying-JDQ-33.json) | [联合模型，分频未验收](JDQ33/eda/README.md) |
| Jiaying JDQ-49 | [模型图](JDQ49/eda/Jiaying-JDQ-49.json) | [五组振荡与等效混音](JDQ49/eda/README.md) |
| Jiaying JDQ-49A | [模型图](JDQ49A/eda/Jiaying-JDQ-49A.json) | [四组振荡与节奏板](JDQ49A/eda/README.md) |
| Jinjiao KDD3786 | [模型图](KDD3786/eda/Jinjiao-KDD3786.json) | [板级端子和待核项](KDD3786/eda/README.md) |

SDQ-1 以保存后回读的六页图为准，公开副本去掉了在线页面 ID。历史回归样本位于 `fixtures`，请使用表格中的当前版本。JDQ-33 的[前两页](JDQ33/eda/CATALOG.md)已按库件重绘，其余图纸保留模型重建状态。接线检查以各型号的参考网表或模型连接表为准。替代器件、实物脚序与制板仍需单独核验。

在仓库根目录用 Python 3.10 或更高版本运行以下检查。

```sh
python -B SDQ-1/eda/verify_modules.py
python -B -m unittest discover -s SDQ-1/eda
python -B eda-workbench/check.py
```

## 研究资料

[佳莺 JDQ-33 电子琴](JDQ33/index.html) · [建模与三层验收](JDQ33/ACCEPTANCE.md)

[佳莺 JDQ49 五组电子琴](JDQ49/index.html) · [建模与三层验收](JDQ49/ACCEPTANCE.md)

[佳莺 JDQ49A 四组节奏电子琴](JDQ49A/index.html) · [节奏译码与三层验收](JDQ49A/ACCEPTANCE.md)

电路工作台　[JDQ-49](JDQ49/workbench.html) · [JDQ-49A](JDQ49A/workbench.html) · [使用与覆盖验证](engine/workbench.md)

[共享求解引擎](engine/README.md) · [SDQ-1 三层验收](SDQ-1/ACCEPTANCE.md) · [SDQ-1 实时与网表对照](SDQ-1/wasm-check.csv)

- [金角 KDD3786](KDD3786/README.md) · [演奏网页](KDD3786/index.html) · [XSPICE 说明](KDD3786/spice/README.md)
- [佳莺 SDQ-1](SDQ-1/index.html) · [建模记录](SDQ-1/README.md)

## 公开版范围

仓库保留研究源码、网表、仿真结果、演奏需要的数据和合成音频。原始录像、实录音频、照片、手册扫描件、私有编辑器备份以及本地编译工具链未随库发布。研究页面中的部分原始资料链接只在备有这些资料的本地环境可用。完整重建和校准脚本还需要对应的输入资料、元件缓存或外部工具。Three.js 的许可随文件保留，见 [engine](engine/three-LICENSE.txt) 与 [KDD3786](KDD3786/three-LICENSE.txt)。
