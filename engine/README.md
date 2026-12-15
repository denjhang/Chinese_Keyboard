# 复古电子琴共享引擎

[打开 SDQ-1](../SDQ-1/index.html) 后可在声源菜单选择 ngspice、WASM 或原有的分段近似。下载或移动时保留型号目录与本目录的相对位置。

## 三层边界

| 层次 | 共享部分 | SDQ-1 的实现 |
|---|---|---|
| 研究验证 | SPICE 元件、节点与测量约定 | [netlist.js](../SDQ-1/netlist.js) 从元件值导出两种方言。ngspice 41 和 [LTspice 26.1.1](../SDQ-1/SDQ-1-LTspice.cir) 已分别运行，见[验收记录](../SDQ-1/ACCEPTANCE.md)。 |
| 实时计算 | [core.cpp](core.cpp)、[runtime.js](runtime.js) | [realtime.js](../SDQ-1/realtime.js) 将元件参数映射成定时器、分频链、输入网络与输出端口。 |
| 交互展示 | [viewer.js](viewer.js) 提供 Three.js 相机、分层、拾取与缩放。core.js 内嵌离线 WASM 字节码。 | [assembly.js](../SDQ-1/assembly.js) 定义外形和位号，[response.js](../SDQ-1/response.js) 保存可选声学校准，[playback.js](../SDQ-1/playback.js) 接入音频线程。 |

## 新型号接入

1. 在型号目录保留自己的器件清单、网表、图纸依据、机械模型、声学响应与测量记录。用相同的输入和负载分别生成参考求解与实时配置。
2. 调用 `new RetroVoice(module, config, rate)`。config.nodes 是非接地节点数，编号从 0 开始，−1 表示参考地。parts 每条为 [类型, 正端, 负端, SI 数值]，目前支持 R、C 和独立电压源 V。矩阵总阶数最多 20，电容最多 24 个。元件变化时重新建立实例。
3. 单独测试线性网络时按电压源添加顺序调用 `voice.e.setSource(index, volts)`，每一步调用 `voice.e.advance(node)` 返回该节点电压。电容按后向欧拉离散，矩阵建立后缓存逆矩阵。浮置及奇异网络在初始化时拒绝。
4. 若使用本版单音声路，timers 的前两项分别配置低频和主振荡器，dividers 控制脉冲链的恢复与触发。route 指定激励源和分频抽头，output 连接晶体管驱动与扬声器端口。以 `voice.fill(float32Array)` 取得电压序列。每个语音实例独立保存电容、开关和分频状态。切换键位或改参会重建声路，暂不保持跨键的电荷历史。
5. 在型号文件中定义机械分层并绑定元件 ID。复用 assemblyViewer 时传入画布容器、几何构造函数和拾取回调。不要把估算的器件布局当作 PCB 走线。

## 数值模型和核对

SDQ-1 使用四倍子步。RC 振荡器按集电极恢复量、基极充电与跨阈值剩余时间推进。交叉耦合分频器按注入电荷与恢复时间判定触发。MNA 解输入电阻网络和 W1，随后通过戴维南电阻估计 BG9 基极电流。互补输出级为分段模型，WDF 仅用于 1C13 串联负载端口，电容端口电阻为 Δt/(2C)，上一步入射波成为下一步反射波。电路的其余部分依然有专用拓扑。任意 SPICE 网表、锗管结电荷和未知芯片不能直接自动转换为实时模型。

- 在仓库根目录运行 `node engine/build.cjs`。需要支持 wasm32 的 Clang++ 和 wasm-ld，可用 CXX、WASM_LD 指定路径。生成 core.wasm 和离线加载文件 core.js，不需要联网。
- 运行 `node engine/verify.cjs`。每个键和音色渲染 0.5 秒，舍去前 0.1 秒，计算过零频率与去直流后的负载有效值。另用 2 秒序列读取低频振荡器的翻转时刻。结果见 [wasm-check.csv](../SDQ-1/wasm-check.csv) 和 [wasm-report.json](../SDQ-1/wasm-report.json)。
- WASM 与 SPICE 共用型号参数。WASM 把发生阈值翻转的子步分为两段，分别推进两个集电极。SDQ-1 适配器用统一的 0.987、0.962 倍等效定时系数和 BG9 额外 37 mV 钳位压降，近似简化模型省略的基极负载和开关效应。这些系数用 ngspice 的第 1、6、14、24、29 键两档拟合，没有按键查表校音。58 组误差含上述拟合点，适用条件为当前默认值和 W1 40%。
- 参考键低档约 275.60 Hz、0.296 V，ngspice 约 275.21 Hz、0.290 V。高档约 551.18 Hz、0.314 V，ngspice 约 550.32 Hz、0.311 V。最大音高偏差 6.77 音分以内，负载有效值偏差 3.27% 以内。WASM 低频振荡约 5.108 Hz。
- KDD3786 复用试验直接读取原 CAD 数据，取 R22、R23、R32、R33、C23 和 W1，按 T1 接通、亮音支路断开的简化条件施加 1 V 和 0 V。检测首步响应与稳态分压，后者约 0.255754 V。现有 KDD3786 页面继续使用原引擎。

Three.js 使用库中已有版本，许可证见 [three-LICENSE.txt](three-LICENSE.txt)。

