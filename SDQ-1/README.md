# 佳莺 SDQ-1 双音色电子琴

[设计原则](DESIGN.md) · [操作技巧和 MCP 验证记录](LCEDA.md) · [六页原理图回读](eda/Jiaying-SDQ-1-readback.json) · [模块与网络清单](../easyeda-standard-mcp/docs/projects/Jiaying%20SDQ-1.md)

嘉立创 EDA 标准版工程为 Jiaying SDQ-1，沿用原图框和尺寸。页签从 01 Power 到 06 Audio，按模块划分。有估值和自绘符号，具体见操作记录。复核最近一次回读时可在本目录执行 `python -B eda/verify_modules.py eda/Jiaying-SDQ-1-readback.json`。

## 三层验收

[验收结果](ACCEPTANCE.md) · [ngspice 网表](SDQ-1.cir) · [LTspice 网表](SDQ-1-LTspice.cir) · [LTspice 扫描](SDQ-1-sweep.cir)

在此目录的现有 PowerShell 中运行以下命令即可复核。需要本机已配置的 Python、NumPy、Node、Clang、wasm-ld、Playwright、Chromium 和两个仿真器。测试不启动常驻服务。

```powershell
$py = "$HOME/.cache/codex-runtimes/codex-primary-runtime/dependencies/python/python.exe"
& $py accept.py
```

完整运行检查型号与键链，重建并检测 WASM，逐条复核 ngspice 原始瞬态和网页波形，重新求解参考键两档，启动 LTspice 批处理交叉验证，并用无头 Chromium 测试演奏、改参和三维联动。ngspice 按网表摘要复用临时目录数据，缓存缺失时重新求解。仅需从现有测量重建报告时用 `accept.py --report-only`。

LTspice 26.1.1 使用[厂商发布的 Windows 包](https://ez.analog.com/design-tools-and-calculators/ltspice/f/q-a/606449/ltspice-home-page-is-broken)，签名由 Analog Devices International UC 提供。本机采用解包目录 `%LOCALAPPDATA%\SDQ-LTspice-26.1.1`，其他位置可通过 SDQ_LTSPICE 指定可执行文件。程序在隔离桌面用 -b 运行，首次使用选择不共享匿名诊断。单线程 Gear 模式用于避免本机并行求解下的调度停滞。首次初始化库耗时较长。

比较的是不同求解器对同一组估值的结果。拟合和仿真通过不代表原厂电阻已找回，也不代表三维尺寸经过测绘。短周期播放与实琴慢颤音的区别见下文。

保留相邻的 engine 目录。声源菜单中选择“WASM · 实时电路”可在演奏时改动元件，工作台显示与默认 ngspice 波形的对照。切换声源会恢复对应的默认器件参数。详见[共享引擎与验证](../engine/README.md)。在“3D 拆解”中可旋转、缩放、分离琴体与电路、点键试听，或选择器件后查看对应电路。三维几何用于讲解，板上位置未经实物核验。

用桌面浏览器打开 [index.html](index.html)。默认使用 ngspice 41 全网表瞬态分析生成的 58 组电压波形。在电路工作台播放 [原录音](AB.wav)，然后按“保持 C 键”和“切换音色”。[SPICE 试听](spice.wav)按低、高、低、高各一秒排列，统一峰值归一化，未混入录音。默认关闭录音响应校准。

## ngspice 运行记录

[参考网表](SDQ-1.cir) 是第六键（第四个白键）低档、W1 为 40% 的通电状态。[逐键结果](spice-check.csv) 中 key 从 1 开始，tap 为 K1 触点，hz 为 BG4 频率，freq 为整周期重采样后的播放频率，rms 为去直流的负载交流有效值（V）。start 为取样起点（秒），cycles 为循环周期数，excluded 为超出周期容差的间隔数。

初始梯形积分下部分分频翻转异常。改用 Gear、reltol=0.0001、bypass=0、最大步长 6 μs。按参考键和录音微调等效 1C1、1C2、1C3 为 1.56 μF、3.45 μF、10.34 nF。其余参数见 [SPICE 参数表](spice-params.json)。第六键仿真 650 ms，去掉起振后 BG1 最后两个周期约 196.2 ms，对应 5.10 Hz。BG1 的频率不代表实际调制深度已匹配。其余键仿真 49 ms，只覆盖局部稳态，不能保留完整慢颤音。58 组均检测到连续分频，3.5% 周期偏差阈值下剔除 0 个间隔。

从 V(vcc)−V(speaker) 提取连续整周期，插值到四倍采样率，低通后抽取至 48 kHz，去直流并编码为 16 位 PCM。离线播放时音量滑块只改播放增益。器件修改后需本机重算或切到实时分段近似。短波形循环不能还原每次上电、按下和释放的瞬态。

## 在这台 Windows 电脑复现

安装目录为 `%LOCALAPPDATA%\ngspice-41\Library\bin`。使用 conda-forge 的 ngspice-exe 41 h295a5eb_0 控制台程序。Python 调用均使用 CREATE_NO_WINDOW，禁用用户启动脚本，采用批处理和临时日志。无需启动图形程序。

在本目录的现有 PowerShell 终端中使用下列命令。前两行启动可选的本机重算版，手动打开 [本机工作台](http://127.0.0.1:17861/)，按 Ctrl+C 停止。服务仅监听回环地址，接收有限范围的数值，由本地固定模板生成网表。重算用 85 ms 瞬态，结果仅保留在当前页面。

```powershell
$py = "$HOME/.cache/codex-runtimes/codex-primary-runtime/dependencies/python/python.exe"
& $py local.py
```

重新生成全部波形时，依次执行 `node decks.cjs`、`& $py render.py`、`& $py bank.py`。中间波形缓存在系统临时目录，按网表摘要区分。单独执行 `& $py spice.py` 可打印参考网表节点统计。网表内三极管模型和缺失阻容仍为估值，数值收敛不等同于实物器件辨识。

## 实时分段近似模式

以下是另一种可选求解路径，方便实时改参和断路实验。[负载试听](load.wav) 与 [校准试听](model.wav) 对应此模式。

## 证据与推断

以[说明书第 4 页](佳莺SDQ-1说明书带原理图.pdf)及[演示视频](https://www.bilibili.com/video/BV1CDk7B8EqU/)为依据。视频 71.77–77.39 秒内，右手按从左起第四个白键，左手切换音色。把这个键视作 C 位，按低音谱号对应单簧管、高音谱号对应长笛推断 K1-c 低、K1-a 高。铭牌和开关字符不够清楚，音色名称与触点的对应仍属推断。

| 部位 | 依据及处理 |
|---|---|
| 2R1–2R28、29 个触点 | 图中只有位号。假定左端悬线与 1R6 上端相接。0 为最左键，n 键接入前 28−n 段。多键按下按最短路径求解，忽略并联触点电阻的小差异。 |
| 1R6、1RW1、1RW2 | 1R6 模糊，取 22 kΩ。原先的 62 kΩ 在当前电容和阈值下无法达到实琴高档频率。1RW2 先取 5 kΩ，以最高键反求 1RW1，约 4.29 kΩ。以低档 C 位 275 Hz 为锚点按十二平均律反算其余键的累计电阻，相邻差取整到 Ω。编辑后不自动校音。 |
| BG1、BG2 与 1R1–4、1C1–2 | 1C1、1C2 纸面暂读 1、2.2 μF。为匹配 5.1 Hz 周期，将等效值取 1.50、3.32 μF。这里把阈值和读图等误差也归入 RC 时间常数。 |
| BG3、BG4 与 1R5–9、1C3–5 | 取 10 nF、4.7 nF、2.2 μF。1R4 的恢复电流经 1R9、1C5 形成时变偏置，调制系数按两档频偏估为 1.06/V。 |
| K2、J、1R10、1D1–4 | 电池与外接电源按同为 6 V 处理。750 Ω 串联四管稳压支路，单管按 3 mA 时 0.65 V 的局部线性模型估算，以平均集电极负载近似稳压轨。 |
| BG5–8、1R11–20、1C6–12 | 两级交叉耦合双稳态。1C6、1C9、1C10 暂取 4700、1500、500 pF，1C10 按二级公共节点对地处理。四个反馈电容各按 510 pF。按集电极与基极网络戴维南等效、负脉冲电荷分享和上次翻转后的恢复程度判定能否翻转。 |
| K1、1R21、W1、1R22、BG9 | BG5 或 BG8 集电极经 5.6 kΩ、10 kΩ 电位器、10 kΩ 驱动电阻送入 BG9。用滑臂等效源求基极电流。 |
| BG10、BG11、1R23、1C13、Y | 按互补输出级处理。1 kΩ 反馈接扬声器下端与驱动级，100 μF 耦合至 8 Ω。硅管和疑似锗管的导通压降取 0.65、0.32 V。功放三管 β 分别估为 105、100、75。 |

## 求解边界

[circuit.js](circuit.js) 按器件功能分段求解。对于每对自激管，用另一半周的恢复时间 t 算集电极摆幅 ΔV = (V−VCEsat)(1−exp(−t/RcC))，再算本半周 T = RbC ln(1+ΔV/(V−VBE))，交替迭代。主振荡事件推动分频器，输出每采样点按四个子步求解。1C13 采用后向欧拉，按输出级导通方向和 BG9 饱和状态切换电流方程。示波器为播放端信号，负载读数为校准前估计，频率读数按工作点及翻转计数显示。

模型省略完整结电荷、各级双向瞬态负载、电池内阻、输出限流与扬声器电感。电子开关断路用于隔离功能。极端值和大音量下不宜按算出的功率判断实机性能。缺失器件不能从单声道录音唯一确定。

网页可导出当前键位、音色和参数。分段模型的颤音倍率、断路演示状态不写入网表。

## 校准与复现

- 在本目录运行 `node verify.cjs`，检查器件数量、29 键、分频、颤音、断路及负载响应。
- 运行 `python calibrate.py`，需 Node.js 与 NumPy。先用视频 71.90–72.24 秒和 72.55–73.24 秒拟合公共频响。以奇次谐波附近 ±2.5% 的能量差估计增益，限幅并插值，生成 1024 点 FIR。低于 275 Hz 和高于 4950 Hz 的曲线为外推。运行时不混入原录音。
- [comparison.txt](comparison.txt) 对照 73.65–74.65 秒和 75.35–76.85 秒。频率取所跟踪谐波换算基频的第 5、95 百分位。谐波为相对各自基频的 dB 值。后两段仅对频响拟合留出，已用于颤音估计。频响含房间、麦克风及视频编码影响，不能代表另 28 个键的实测结果。

## 通用资料

[3DG6 数据表](https://img.cissdata.com/datasheet/b6/87/b68750e9fd0ac6e1de6ea68fa1a45809.pdf)用于核对管型及饱和压降范围。[Falstad 电路示例](https://www.falstad.com/circuit-java/directions.html)用于核对自激和双稳态工作原理。[ngspice 文档](https://ngspice.sourceforge.io/docs.html)用于参考器件及网表写法。没有引用其他合成器的固件或采样库。

