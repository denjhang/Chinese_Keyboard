from analysis.envelope import samples
from pathlib import Path
import wave,base64,numpy as np
mix=np.fromfile('analysis/mixed.bin',dtype='<f4')
src=samples(1,250.37,len(mix)/24000)[:len(mix)].mean(axis=1)
def normalize(x):
 x=x-x.mean();x=x*.12/np.std(x)
 x[:160]*=np.linspace(0,1,160);x[-160:]*=np.linspace(1,0,160)
 return np.clip(x,-1,1)
with wave.open('Organ-ABC.wav','wb') as w:
 w.setparams((1,2,24000,0,'NONE','NONE'))
 for x in [src,np.fromfile('analysis/dry.bin',dtype='<f4'),mix]:
  w.writeframes((normalize(x)*32767).astype('<i2').tobytes());w.writeframes(bytes(12000))
html=Path('index.html').read_text(encoding='utf8')
if 'Organ-ABC' not in html:
 html=html.replace('<div id=stage>', '<div id=stage>').replace('</section>','<details><summary>Organ 对拍 · 原声 / 持续音 / 门控混合</summary><p>《简单介绍》4:10.37 起的混合录音 → 同频 K4 持续音 → K4 与 K2 支路叠加。每段约 2.29 秒，音量按均方根对齐。按 161 Hz、105 BPM 建模，未分离说话和环境声。</p><audio controls src="Organ-ABC.wav"></audio></details></section>',1)
 Path('index.html').write_text(html,encoding='utf8')

