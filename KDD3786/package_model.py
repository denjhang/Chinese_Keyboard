from pathlib import Path
from zipfile import ZipFile,ZIP_DEFLATED
import re,json,csv
s=Path('index.html').read_text(encoding='utf8')
sources=re.findall(r'<script src="(.*?)"></script>',s)
for name in sources:
 code=Path(name).read_text(encoding='utf8')
 assert '</script' not in code.lower(),name
 s=s.replace(f'<script src="{name}"></script>','<script>\n'+code+'\n</script>')
import base64
contact_audio=['analysis/contact-'+s+'.wav' for s in ['reference','baseline','accomp','mand_B']]
contact_audio+=['analysis/driver-'+s+'-pressure.wav' for s in ['free','sealed']]
contact_audio+=['analysis/contact-mix_'+s+'.wav' for s in ['B','off','A','photo']]
contact_audio.append('analysis/contact-stereo.wav')
contact_audio.extend('analysis/photo-'+s+'-pressure.wav' for s in ['free','sealed'])
contact_audio.append('analysis/photo-shared-pressure.wav')
contact_audio.extend(f'analysis/rail-W4-{k}.wav' for k in (20,40,60,80,95,100))
for f in ['analysis/organ-reference.wav','analysis/organ-circuit.wav','spice/speakers.wav']+contact_audio:
 s=s.replace('src="'+f+'"','src="data:audio/wav;base64,'+base64.b64encode(Path(f).read_bytes()).decode()+'"')
s=s.replace('src="Organ-ABC.wav"', 'src="data:audio/wav;base64,'+base64.b64encode(Path('Organ-ABC.wav').read_bytes()).decode()+'"')
Path('KDD3786.html').write_text(s,encoding='utf8')
data=json.loads(Path('KDD3786.json').read_text(encoding='utf8'))
with open('pins.csv','w',encoding='utf-8-sig',newline='') as file:
 w=csv.writer(file)
 w.writerow('位号 标值 模块 板号 端子 网络 X Y 原理图X 原理图Y 定位 光学检查 备注'.split())
 for p in data['parts'].values():
  for j,n in enumerate(p['nets']):
   w.writerow([p['id'],p['value'],p['block'],p['board'],j+1,n,*p['pads'][j],*p['at'],p['placement'],p['padCheck'][j],p['note']])
with open('harness.csv','w',encoding='utf-8-sig',newline='') as file:
 w=csv.writer(file)
 w.writerow('网络 端点1 X1 Y1 端点2 X2 Y2 颜色候选 核验情况 实拍M_X 实拍M_Y 实拍线色 照片与像素坐标'.split())
 for a in data['wires']:w.writerow([a['net'],'M',*a['M'],'R',*a['R'],a['label'],a['confidence'],*a['M'],a['label'],str(a.get('observations',''))])
 for a in data['external']:w.writerow([a['net'],a['source']+'.'+str(a['pin']),*a['X'],a['board'],*a['end'],a['color'],a['note'],*a.get('photoEnd',['','']),a.get('photoColor',''),str(a.get('observations',''))])
with open('jumpers.csv','w',encoding='utf-8-sig',newline='') as f:
 w=csv.writer(f)
 w.writerow(['编号','面','主照片','起点像素','终点像素','复核照片','路径 XYZ（板内 X、纵坐标、高度）','状态'])
 for j in data['jumpers']:w.writerow([j['id'],j['face'],j['ref'],j['pixels'][0],j['pixels'][-1],','.join(j['other']),j['points'],j['confidence']])
with open('paper-jumpers.csv','w',encoding='utf-8-sig',newline='') as f:
 w=csv.writer(f)
 w.writerow(['图纸','板','编号','网络','起孔','终孔','坐标 XYZ','证据'])
 for j in data['paperJumpers']:w.writerow(['B',j['board'],j['id'],j['net'],*j['pins'],j['points'],j['ref']])
with open('tone-photo.csv','w',encoding='utf-8-sig',newline='') as f:
 w=csv.writer(f)
 t=data['tonePhoto']
 w.writerow(['标记','图纸网络','正面像素','背面像素','投影偏差 px','实拍版 CAD XY','说明','正面来源','背面来源'])
 for ref,p in data['parts'].items():
  if not (m:=p.get('toneMount')):continue
  for i,(xy,px) in enumerate(zip(m['pads'],m['rearPixels'])):
   note='孔位可见，焊锡未确认' if i+1 in m.get('uncertain',[]) else '照片定位，未测通断'
   w.writerow([f'{ref}.{i+1}',p['nets'][i],'',px,'',xy,note,t['front'],t['rear']])
 for j in data['jumpers']:
  if 'toneRearPixels' not in j:continue
  for i,k in enumerate([0,-1]):
   w.writerow([j['id']+'.'+str(i+1),'',j['pixels'][k],j['toneRearPixels'][i],j['residualPx'][i],j['points'][k][:2],j['confidence'],j['ref'],t['rear']])
with open('rhythm-photo.csv','w',encoding='utf-8-sig',newline='') as f:
 w=csv.writer(f)
 w.writerow(['标记','网络候选','正面原图像素','背面原图像素','投影偏差 px','实拍版 CAD 坐标','说明'])
 via=data['rhythmPhoto']['via']
 w.writerow(['K3.VIA','S2','',via['pixel'],'',via['xy'],via['note']])
 for ref,p in data['parts'].items():
  if 'photoReference' in p:w.writerow([ref,'','','','','','只在图 B 定位'])
  if not (fp:=p.get('photoFootprint')):continue
  for i,(xy,px) in enumerate(zip(fp['pads'],fp['rearPixels'])):
   w.writerow([ref+'.'+str(i+1),p['nets'][i],'',px,'',xy,fp['note']])
  for a in fp.get('extra',[]):w.writerow([ref+'.AUX' if a['net'] else '未见焊锡',a['net'],'',a['rear'],'',a['xy'],'照片附加孔'])
 for j in data['jumpers']:
  if 'rearPixels' not in j:continue
  for i in [0,-1]:w.writerow([j['id']+('.1' if i==0 else '.2'),'',j['pixels'][i],j['rearPixels'][i],j['residualPx'][i],j['points'][i],j['confidence']])
with ZipFile('KDD3786-model.zip','w',ZIP_DEFLATED) as z:
 z.write('rhythm-photo.csv')
 z.write('tone-photo.csv')
 for file in ['contact-edges.py','test-contact-edges.py','contact-edges.json']:
  z.write('analysis/'+file)
 z.write('rhythm_photo.py')
 z.write('gate_photo.py')
 z.write('tone_photo.py')
 z.write('realtime/test-tone-photo.cjs')
 for f in ['analysis/t6.cjs','analysis/t6.py','analysis/t6.json','analysis/t6-meta.json','realtime/test-t6.cjs']:z.write(f)
 for f in ['analysis/rail-harmonics.py','analysis/rail-harmonics.json','realtime/test-partials.cjs']:z.write(f)
 for f in ['spice/paths.py','spice/run-paths.py','analysis/rail.cjs','analysis/rail.py','realtime/test-rail.cjs']:z.write(f)
 for f in ['spice/rail-start.py','spice/rail-start.json']:z.write(f)
 for step in [4,2,1]:
  for ext in ['cir','log','dat']:z.write(f'spice/rail-start{step}.{ext}')
 for f in ['analysis/rail-partial.json','analysis/rail-reference.json']:
  if Path(f).exists():z.write(f)
 for row in json.loads(Path('analysis/paths-factorial.json').read_text())['rows']:
  deck=Path('spice/paths-'+row['tag']+'.cir')
  z.write(deck)
  stamp=deck.with_suffix('.ok')
  if stamp.exists():
   from hashlib import sha256
   dat=deck.with_suffix('.dat')
   assert stamp.read_text().split()==[sha256(p.read_bytes()).hexdigest() for p in (deck,dat)]
   for f in [stamp,dat,deck.with_suffix('.log')]:z.write(f)
 for f in ['analysis/held_am.py','analysis/paths.cjs','analysis/paths.py','analysis/paths-factorial.json','analysis/paths-report.json']:z.write(f)
 for f in ['analysis/causal.cjs','analysis/causal.py','analysis/causal.json','analysis/causal-meta.json','realtime/test-causal.cjs']:z.write(f)
 for ext in ['cjs','py','json']:z.write('analysis/gate-charge.'+ext)
 z.write('analysis/gate-step.cjs')
 z.write('realtime/pre-event.wasm')
 for ext in ('py','cjs','json'):z.write('realtime/clock-edge.'+ext)
 for ext in ('py','cir','dat','log'):z.write('spice/clock-edge.'+ext)
 z.write('spice/test-sync.py')
 for ext in ['cjs','py','json']:z.write('realtime/pump.'+ext)
 z.write('realtime/pump-before.json')
 z.write('realtime/pump-avalanche.json')
 z.write('realtime/pump-linear.json')
 z.write('spice/pump.py')
 for case in ('pump','pump-half','pump-eb5','pump-eb6','pump-eb7'):
  for ext in ('cir','dat','log'):z.write('spice/'+case+'.'+ext)
 z.write('realtime/clock-ripple.json')
 for case in ('ripple','c45'):
  for ext in ('cir','dat','log'):z.write('spice/clock-'+case+'.'+ext)
 for f in ('live-accuracy','live-cost'):
  for ext in ('cjs','json'):z.write('analysis/'+f+'.'+ext)
 z.write('realtime/local-regression.cjs')
 for f in ['schur.cjs','schur.inc','schur.wasm','test-schur.cjs','schur-events.cjs','schur.json','schur-events.json']:z.write('realtime/'+f)
 for ext in ('cjs','json'):z.write('realtime/queue-replay.'+ext)
 for variant in ('all','fill'):
  for ext in ('wasm','json'):z.write('realtime/local-'+variant+'.'+ext)
 for f in ['pre-air.wasm','air-regression.cjs','air-regression.json']:z.write('realtime/'+f)
 z.write('paper-jumpers.csv')
 for f in ['analysis/left-mix.cjs','analysis/left-mix.json']:z.write(f)
 for f in ['organ_measure.py','photo-contacts.json','photo-response.py','photo-response.json','photo-free-volts.wav','photo-sealed-volts.wav']:z.write('analysis/'+f)
 z.write('realtime/test-photo.cjs')
 for f in ['analysis/rhythm-cycle.cjs','analysis/rhythm-cycle.json','realtime/test-rhythm-cycle.cjs']:z.write(f)
 z.write('spice/check-rhythm-contacts.py')
 for f in ['spice/trigger-paths.py','analysis/trigger-paths.cjs','analysis/trigger-paths.json']:z.write(f)
 for style in (0,1):
  for ext in ('cir','json','log','dat'):z.write(f'spice/trigger-{style}.{ext}')
 for f in ['analysis/reset-pulse.cjs','analysis/reset-pulse.json','analysis/rhythm-frame-reset.json']:z.write(f)
 for ext in ['py','cir','log','dat']:z.write('spice/reset-pulse.'+ext)
 for f in ['spice/link-cuts.py','analysis/check-link-cuts.cjs','analysis/link-cuts.json']:z.write(f)
 for cut in ['BJ3','BJ6','PLUCK','MELODY']:
  for ext in ['cir','dat']:z.write(f'spice/cut-{cut}.{ext}')
 for f in ['ports.cpp','ports.wasm','check.cjs','build.ps1','mna.cpp','mna.wasm','bench.cjs','compare.cjs','compare.json','wasm.wav']:z.write('realtime/'+f)
 for f in 'full.py full.cir osc.py oscillator.cir sweep.py keys.csv report.json analyze.py compare.json speakers.wav run.sh README.md'.split():z.write('spice/'+f)
 z.write('test-modes.cjs')
 for f in ['analysis/feedback-keys.cjs',*Path('analysis').glob('keys-2A-*.json')]:z.write(f)
 for f in ['analysis/keys-cross.cjs','analysis/keys-cross.json','spice/keys2a.py',*Path('spice').glob('keys2a-*.cir'),*Path('spice').glob('keys2a-*.dat')]:z.write(f)
 for f in ['analysis/octave-check.py','analysis/octave-check.json','spice/feedback.py','spice/feedback.cir','spice/feedback.dat','analysis/feedback-run.cjs','analysis/feedback-run.json','analysis/feedback-check.py','analysis/feedback-check.json','analysis/filter-study.cjs','analysis/filter-study.py','analysis/filter-run.json','analysis/filter-study.json']:z.write(f)
 for f in ['realtime/after-pass.wasm','realtime/archived-board.cjs','analysis/check-k4.cjs','analysis/k4-check.json','spice/k4.py']:z.write(f)
 for i in range(1,7):
  for ext in ['.cir','.dat']:z.write(f'spice/k4-{i}'+ext)
 z.write('realtime/test-contact-review.cjs')
 for f in ['live-drivers.cjs','live-drivers.json']:z.write('realtime/'+f)
 for f in ['before-pass.wasm','paired-bench.cjs','paired.json','kernel-regression.cjs','kernel-regression.json']:z.write('realtime/'+f)
 for f in contact_audio:z.write(f)
 for f in ['analysis/organ-mix.cjs','analysis/organ-mix.json']:z.write(f)
 for f in ['analysis/organ-phase.py','analysis/organ-phase.json','analysis/organ-c62.json','analysis/contact-mix_c62.wav']:z.write(f)
 for f in ['analysis/organ-c62-5.json','analysis/contact-mix_c62-5.wav']:z.write(f)
 for f in ['organ-live.cjs','organ-live.py','organ-live-run.json','organ-live-metrics.json','organ-live-paths.json']:z.write('analysis/'+f)
 for m in ['free','sealed']:
  for ext in ['.cir','.dat']:z.write('spice/'+m+ext)
  z.write('analysis/driver-'+m+'-volts.wav')
 for s in ['check','contacts']:
  for ext in ['.cjs','.json']:z.write('analysis/driver-'+s+ext)
 for f in ['contact-audit.py','contact-audit.json','render-contacts.cjs','contact-metrics.py','contact-metrics.json','contact-runs.json']:z.write('analysis/'+f)
 for f in ['analysis/trace-mand.cjs','analysis/trace-mand.json','spice/trace_B.cir','spice/trace_B.dat']:z.write(f)
 for f in ['analysis/check-mand.cjs','analysis/mand-check.json','spice/mand_B.cir','spice/mand_B.dat']:z.write(f)
 for f in ['organ-paths.cjs','organ-paths.py','organ-paths.json']:z.write('analysis/'+f)
 z.write('realtime/test-panel.cjs')
 z.write('realtime/test-review.cjs')
 z.write('realtime/test-performance-panel.cjs')
 z.write('realtime/test-cap-probes.cjs')
 for f in ['realtime/test-bjt.cjs','analysis/bjt-compare.cjs','analysis/bjt-compare.json']:z.write(f)
 for ext in ['py','cir','json','log','dat']:z.write('spice/bjt-probes.'+ext)
 for ext in ['cir','log','dat']:z.write('spice/transport.'+ext)
 for ext in ['cjs','json']:z.write('analysis/pulse-step.'+ext)
 for ext in ['cjs','json']:z.write('realtime/newton-bench.'+ext)
 z.write('analysis/bjt-compare-local.json')
 for f in ['key-matrix.cjs','key-matrix.json','test-matrix.cjs']:z.write('realtime/'+f)
 for f in ['test-release.cjs','release.json']:z.write('realtime/'+f)
 z.write('realtime/release-current.json')
 for f in ['test-controls.cjs','controls.json']:z.write('realtime/'+f)
 for ext in ['cjs','json','wav']:z.write('analysis/control-take.'+ext)
 for ext in ['py','json','cir','log','dat']:z.write('spice/control-switch.'+ext)
 for ext in ['cjs','json']:z.write('analysis/control-switch.'+ext)
 for ext in ['py','cir','json','dat','log']:z.write('spice/overlap.'+ext)
 for ext in ['cjs','json','wav']:z.write('analysis/overlap.'+ext)
 z.write('realtime/test-overlap.cjs')
 for ext in ['cir','json','log','dat']:z.write('spice/release-tail.'+ext)
 for f in ['release-tail.cjs','release-reference.json','release-runs.json']:z.write('analysis/'+f)
 for ext in ['wav','json']:z.write('analysis/release-fine.'+ext)
 for tag in ['fine','finer']:
  z.write('analysis/organ-'+tag+'.json')
  z.write('analysis/contact-mix_'+tag+'.wav')
 for ext in ['py','json']:z.write('analysis/stereo-loss.'+ext)
 for ext in ['cjs','json','wav']:z.write('analysis/mic-pair.'+ext)
 for ext in ['py','json']:z.write('analysis/mic-study.'+ext)
 for ext in ['cjs','py','json']:z.write('analysis/reflection.'+ext)
 for ext in ['cir','dat','log']:z.write('spice/shared.'+ext)
 for f in ['analysis/photo-shared-contacts.json','analysis/photo-shared-volts.wav','realtime/test-air.cjs']:z.write(f)
 for f in ['clock-port.cjs','clock-port.json','pre-clock-port.wasm','pre-clock-port.json','pre-clock-matrix.json','release-phase.cjs','release-phase.json']:z.write('realtime/'+f)
 for f in ['transport.cjs','transport.json','bjt-compare-transport.json','organ-transport.json','contact-mix_transport.wav']:z.write('analysis/'+f)
 for ext in ['cir','json','log','dat']:z.write('spice/bjt-supply.'+ext)
 for f in ['analysis/bjt-supply.json','analysis/supply-check.cjs','analysis/supply-check.json']:z.write(f)
 z.write('KDD3786-B.glb')
 for f in ['clock-isolation.cjs','clock-isolation.py','clock-isolation.json','clock-transfer.json']:z.write('analysis/'+f)
 for f in ['check-2a.cjs','check-2a.json']:z.write('realtime/'+f)
 z.write('analysis/drive-rounding.json')
 for f in ['analysis/amp-build.cjs','analysis/amp-build.json','analysis/amp-check.py','analysis/amp-check.json','spice/gate-amp-both.cir','spice/amp-both.dat']:z.write(f)
 for f in ['analysis/gate-sweep.cjs','analysis/gate-sweep.py','analysis/gate-sweep.json','analysis/gate-drive.json','analysis/gate-results.json','spice/gate_sweep.py','realtime/test-drive.cjs']:z.write(f)
 for tag in ['reference','Q92-BF-55']:
  for ext in ['.cir','.dat']:z.write('spice/gate-'+tag+ext)
 for f in ['analysis/gate-trace.cjs','analysis/gate-trace.json','analysis/gate-depth.py','analysis/gate-depth.json','realtime/test-gate.cjs']:
  if f not in z.namelist():z.write(f)
 z.write('spice/run-win.ps1')
 for ext in ('py','json'):z.write('analysis/organ-colour.'+ext)
 for f in ['harmonics.py','amp-colour.py','amp-colour.cjs','amp-sweep.py','amp-colour.json']:z.write('analysis/'+f)
 for f in ['spice/r11.py','analysis/r11.cjs','analysis/r11.json']:z.write(f)
 for label in ['low','nom','high']:
  for ext in ['cir','log','dat']:z.write(f'spice/r11-{label}.{ext}')
 for f in ['analysis/tempo-rc.cjs','analysis/tempo-rc.json','spice/tempo_rc.py','spice/tempo_rc.cir','spice/tempo_rc.dat']:z.write(f)
 for f in ['live-error.cjs','live-error.json']:z.write('realtime/'+f)
 for f in ['test-live.cjs','live-study.cjs','live-study.json']:z.write('realtime/'+f)
 for f in ['specialize.cjs','kernels.inc','relaxation.inc','reduction.cjs']:z.write('realtime/'+f)
 for f in ['variant-bench.cjs','variant-bench.json','pre-variants.wasm']:z.write('realtime/'+f)
 for f in ['render-organ.cjs','organ-reference.wav','organ-circuit.wav','compare-direct.py','organ-metrics.json','organ-circuit.json','step-study.cjs','step-study.json']:z.write('analysis/'+f)
 for f in ['ladder.json','analysis/pitchbench.cjs','analysis/tune-ladder.cjs','jumpers.csv','components.py','test-transient.cjs','test-speaker.cjs','Organ-ABC.wav','compare.py','compare.cjs','analysis/envelope.py','package_model.py']:z.write(f)
 for f in sources+['KDD3786.html','index.html','KDD3786.glb','KDD3786.json','README.md','three-LICENSE.txt','pins.csv','harness.csv','verify-model.cjs','export-glb.cjs','assembly-preview.png','build.py','assembly.py','schematic.py','copper.py','audit.py','A.png','B.png']:
  z.write(f)
with ZipFile('KDD3786-model.zip') as z:
 assert z.testzip()==None
 print(len(z.namelist()),'files verified')

