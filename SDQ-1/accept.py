"""Rebuild and verify the three SDQ-1 layers. No UI or persistent server."""
from pathlib import Path
import sys,os,json,csv,subprocess as sp
root=Path(__file__).resolve().parent
def run(args,env=None):
    print('>',*args,flush=True)
    sp.run(args,cwd=root,check=True,env=env,creationflags=getattr(sp,'CREATE_NO_WINDOW',0))
def browser():
    env=os.environ.copy()
    deps=Path.home()/'.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules'
    if deps.is_dir():
        paths=[deps]+[d/'node_modules' for d in (deps/'.pnpm').glob('playwright-core@*')]
        env['NODE_PATH']=os.pathsep.join([str(d) for d in paths]+[env.get('NODE_PATH','')])
    shells=sorted((Path(os.getenv('LOCALAPPDATA',''))/'ms-playwright').glob('chromium_headless_shell-*/**/chrome-headless-shell.exe'))
    if shells:env.setdefault('EXE',str(shells[-1]))
    run(['node','ui-check.cjs'],env)
def report():
    if not __debug__:raise RuntimeError('Enable Python assertions')
    def read(name):return json.loads((root/name).read_text(encoding='utf-8-sig'))
    ng=read('ng-report.json')
    lt=read('lt-report.json')
    cross=list(csv.DictReader((root/'lt-sweep.csv').open()))
    assert len(cross)==58 and {(int(v['key']),v['tap']) for v in cross}=={(k,t) for k in range(1,30) for t in 'ac'}
    assert all(int(v['excluded'])==0 for v in cross)
    pitch=max(float(v['deltaHzPct']) for v in cross)
    amp=max(float(v['deltaRMSPct']) for v in cross)
    assert pitch<=1 and amp<=10
    rt=read('wasm-report.json')
    ui=read('ui-report.json')
    assert len(lt)==len(ng['reference'])==2
    assert ng['paths']==rt['paths']==58 and len(ui['checks'])>=8 and not ui['errors']
    assert rt['maxCents']<=10 and rt['maxRelativeRMS']<=.05 and rt['renderSeconds']<rt['audioSeconds'] and abs(rt['lfoHz']-5.1)<.15
    lines=['# SDQ-1 三层验收','',
      '## 电路研究','',
      'ngspice 41 的 58 组原始瞬态逐一复核。检查元件接线、键位和抽头、采样顺序、分频及播放波形。参考键两档另行重算，并用 LTspice 26.1.1 交叉验证。','',
      f"LTspice 用参数扫描覆盖 29 键两档，各 49 ms。与 ngspice 逐键比较，最大频率偏差 {pitch:.4f}%，最大负载有效值偏差 {amp:.4f}%，各自限值为 1% 和 10%。[逐键记录](lt-sweep.csv) · [扫描网表](SDQ-1-sweep.cir)",'',
      '第六键两档额外运行 650 ms，测量稳态低频振荡及两级分频。','',
      '| 抽头 | 求解器 | BG4 Hz | BG5 Hz | BG8 Hz | BG1 Hz | 负载 V RMS |',
      '|---|---|---:|---:|---:|---:|---:|']
    for x,y in zip(ng['reference'],lt):
        assert x['tap']==y['tap']
        for a,b in [('master','c4'),('first','c5'),('second','c8'),('lfo','c1'),('rms','rms')]:
            delta=abs(y[b]/x[a]-1)
            assert delta<=(.1 if a=='rms' else .05 if a=='lfo' else .01),(a,delta)
        for name,values in [('ngspice',[x[k] for k in ['master','first','second','lfo','rms']]),('LTspice',[y[k] for k in ['c4','c5','c8','c1','rms']])]:
            lines.append('| '+x['tap']+' | '+name+' | '+' | '.join(f'{v:.4f}' for v in values)+' |')
    lines.extend(['','两种 SPICE 求解器的交叉检查限值为主振荡与两级分频各 1%、低频振荡 5%、交流负载有效值 10%。使用第六键两档，模型参数包含录音估值。','',
      '## 实时求解','',
      f"58 条路径最大音高偏差 {rt['maxCents']:.2f} 音分，最大负载有效值偏差 {rt['maxRelativeRMS']*100:.2f}%。验收限值为 10 音分和 5%。合成 29 秒音频用时 {rt['renderSeconds']:.3f} 秒。该计时包括初始化，不包含页面绘制。",'',
      f"低频振荡为 {rt['lfoHz']:.3f} Hz。以 ngspice、W1 40% 为对照。校准使用了第 1、6、14、24、29 键，误差统计包含这些键。与实琴的绝对误差和全部音量档的精度不在本次结论内。",'',
      '## 交互展示','',
      'Chromium 实测 ngspice 与 WASM 各 58 组发声。检查键盘、鼠标、音高优先、保持、关机、断路、参数修改、两种网表导出、视频元数据、3D 拆解与器件定位、390 像素布局。页面未报告脚本异常或弹窗。测试使用软件 WebGL。','',
      '## 复核','',
      '[研究测量](ng-report.json) · [LTspice 测量](lt-report.json) · [逐键对照](wasm-check.csv) · [实时统计](wasm-report.json) · [浏览器记录](ui-report.json) · [复跑脚本](accept.py)'])
    (root/'ACCEPTANCE.md').write_text('\n'.join(lines)+'\n',encoding='utf8')
    print('PASS: SDQ-1 research / realtime / interaction')
if __name__=='__main__':
    if '--report-only' not in sys.argv:
        if not __debug__:raise RuntimeError('Enable Python assertions')
        run(['node','verify.cjs'])
        run(['node','../engine/build.cjs'])
        run(['node','../engine/verify.cjs'])
        run([sys.executable,'render.py'])
        run([sys.executable,'research_check.py'])
        run([sys.executable,'ltcheck.py'])
        run([sys.executable,'lt_sweep.py'])
        browser()
    report()

