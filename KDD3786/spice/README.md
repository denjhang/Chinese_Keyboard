# KDD3786 整机 XSPICE 参考

在本目录运行。分发包不含 ngspice 可执行文件。参考环境为 Ubuntu 24.04、ngspice 42（含 XSPICE）、Python 3 和 NumPy。常规安装请使用下列命令。工作区的 run.sh 用于在 WSL 中加载单独解包到 runtime 的本地库，常规安装直接运行 ngspice。

```sh
python3 full.py --key 21 --tone 0 --style 5 --mode 1 --ms 800 --step 4
ngspice -b -o full.log full.cir
python3 analyze.py
python3 sweep.py
```

保持 full.cir、full.log、full.dat 配套。analyze.py 会检查时间终点和分频边沿，并输出 report.json 和 speakers.wav。大文件 full.dat 可以重新生成。回到型号目录，运行 Python 脚本 analysis/compare-direct.py 比较实机录音、ngspice 与 JS，随后运行 package_model.py 打包离线页面。页面上的 ngspice 样本来自已保存的计算，调整参数不会自动调用 ngspice。

## 计算条件

- 直接读 KDD3786.json 的器件连接和参数。电池供电，交流原边断电，话筒和外接插孔高阻，两个扬声器暂用 8 Ω 电阻。不是声压或琴箱模型。
- K1 接通。SK21 在第 1 ms 闭合并保持，控制源只驱动触点。未注入主时钟、音频或节拍。K4 为风琴，K3 为 2/4，K2 单指和弦，W1 至 W5 分别按 85%、85%、45%、0%、50% 的电气位置估计。
- 4069 用连续电压转移曲线和有限上下拉电导。两组定时电容从放电状态起算。4520 使能固定为高，复位固定为低，用触发器链模拟计数，未模拟同步输出的精确延迟。4017 用五级 Johnson 计数器和组合译码，时钟禁止固定为低。开关阈值、输入电容和器件模型参数均有估计值。
- 主振荡器使用实际求解的 VS 和 DIV。输出按 2 µs 间隔线性插值，极短复位脉冲可能漏采。用 513 抽头低通抗混叠后重采样至 48 kHz。左通道为 V9−LSP，右通道为 V9−RSP，共用同一个满幅电压。未加音色均衡。
- keys.csv 是独立主振荡器测试，VS 固定 5.99 V、DIV 固定 0.41 V，频率按 16 分频折算。目标值来自 ladder.json，以实机 E 键为基准，其他键为十二平均律推算。该扫描不代表整机 37 键测量结果。
- compare.json 取每段 50–800 ms，先混合左右声道，计算窗内峰值和 10 ms 均方根起伏。实机录音有房间声及推子操作，起点没有逐节拍对齐。频谱差距仍需排查。

