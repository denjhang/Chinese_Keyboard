from organ_measure import root, load, audit, measure, np, json, wave
with wave.open(str(root/'contact-reference.wav')) as w:
    x=np.frombuffer(w.readframes(w.getnframes()),'<i2').reshape(-1,w.getnchannels())/32768
    report={'reference':measure(x.mean(axis=1),w.getframerate())}
for name,run in load('organ-live-run')['results'].items():
    rate=run['rate']
    x=np.fromfile(root/('organ-'+name+'.f32'),'<f4').astype(float).reshape(-1,2)
    assert len(x)==audit['duration_ms']*rate//1000
    for side,y in zip(('L','R','mix'),(x[:,0],x[:,1],x.mean(axis=1))):
        report[name+'_'+side]=measure(y,rate)
for name,d in report.items():
    print(name,*[round(v,3) for v in d['median'].values()])
(root/'organ-live-metrics.json').write_text(json.dumps(report,indent=2,allow_nan=False))

# Sensitivity only. No gain or polarity change is applied to the instrument.
rate=load('organ-live-run')['results']['fine']['rate']
x=np.fromfile(root/'organ-fine.f32','<f4').astype(float).reshape(-1,2)
rows=[]
for sign in (1,-1):
    for db in range(-24,7,3):
        ratio=sign*10**(db/20)
        d=measure(x[:,0]+ratio*x[:,1],rate)['median']
        rows.append(dict(polarity=sign,right_dB=db,**d))
        print(sign,db,round(d['H4_H1_dB'],2),round(d['depth645_dB'],2))
(root/'organ-live-paths.json').write_text(json.dumps(rows,indent=2,allow_nan=False))
