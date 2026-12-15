from pathlib import Path
import numpy as np,json
root=Path(__file__).resolve().parent
rows=[]
for tag in ['pump','pump-half','pump-eb5','pump-eb6','pump-eb7']:
 ref=np.loadtxt(root.parent/'spice'/(tag+'.dat'),skiprows=1)
 assert abs(ref[-1,0]-.18)<1e-9
 for rate in [0,48000,192000]:
  if rate:
   x=np.fromfile(root/(tag+str(rate)+'.bin')).reshape(-1,13)
   t=(np.arange(len(x))+1)/rate
  else:t,x=ref[:,0],ref[:,1:]
  gb,gq=x[:,2:4].T
  def recovery(y,level):
   i=np.flatnonzero((t[1:]>.04)&(y[:-1]<level)&(y[1:]>=level))[0]
   return 1000*(t[i]-.04+(level-y[i])*(t[i+1]-t[i])/(y[i+1]-y[i]))
  row=dict(case=tag,rate=rate,gbMin=gb.min(),gqMax=gq.max(),gbRecoveryMs=recovery(gb,.5))
  if '-eb' in tag:
   bv=int(tag[-1])
   row['BVEBO']=bv
   row['reversePeakA']=1e-5*np.exp((-gb.min()-bv)/.05)
  if rate:
   for j,node in enumerate('F2 GD GB GQ HB CB CE CC CHBUS MELODY V9 LSP RSP'.split()):
    d=x[:,j]-np.interp(t,ref[:,0],ref[:,j+1])
    row[node+'ReleaseRmsV']=np.mean(d[t>.041]**2)**.5
   for j,label in [(11,'Left'),(12,'Right')]:
    v=x[:,10]-x[:,j]
    target=np.interp(t,ref[:,0],ref[:,11]-ref[:,j+1])
    for name,mask in [('Hold',(t>.005)&(t<=.04)),('Release',t>.041)]:
     row[label+name+'DiffErrorRmsV']=np.mean((v[mask]-target[mask])**2)**.5
     row[label+name+'DiffLevelErrorPct']=100*((np.mean(v[mask]**2)/np.mean(target[mask]**2))**.5-1)
   print('errors',tag,rate,row['gbRecoveryMs']-baseline['gbRecoveryMs'],row['GBReleaseRmsV'],row['GQReleaseRmsV'],flush=True)
   assert abs(row['gbRecoveryMs']-baseline['gbRecoveryMs'])<.15
   assert abs(row['gqMax']-baseline['gqMax'])<.3
   assert row['GBReleaseRmsV']<.005
   assert row['GQReleaseRmsV']<.15
   assert row['CHBUSReleaseRmsV']<.01
   assert max(abs(row[side+'HoldDiffLevelErrorPct']) for side in ['Left','Right'])<3
  else:baseline=row
  print(tag,rate,np.round([row[k] for k in list(row)[2:9]],4))
  rows.append(row)
for rate in (0,48000,192000):
 sweep=[r for r in rows if r['rate']==rate and 'BVEBO' in r]
 assert len(sweep)==3
 assert all(a['gbRecoveryMs']<b['gbRecoveryMs'] and a['reversePeakA']>b['reversePeakA'] for a,b in zip(sweep,sweep[1:]))
 for r in sweep:
  ref=next(x for x in rows if x['rate']==0 and x['case']==r['case'])
  assert abs(r['reversePeakA']/ref['reversePeakA']-1)<.12
(root/'pump.json').write_text(json.dumps(rows,indent=2,allow_nan=False))
