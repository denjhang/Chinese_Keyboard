"""Registration of the K4 resistor bank. Keep paper coordinates independent."""
import numpy as np
def attach(model):
 p=model['parts']
 # R22..R31, chip end then switch end. Native rear photo coordinates.
 ends=[[(1569,648),(1564,791)],[(1511,647),(1512,789)],[(1447,648),(1442,788)],
       [(1384,647),(1377,787)],[(1319,646),(1311,786)],[(1256,643),(1249,785)],
       [(1190,640),(1180,783)],[(891,632),(877,778)],[(765,630),(740,772)],[(815,631),(793,774)]]
 # Front holes, not component centres. Hold out both disputed positions.
 front=[(1447,748),(1495,750),(1554,745),(1609,745),(1673,748),(1726,746),
        (1790,743),(2058,737),(2187,739),(2140,739)]
 fit=[0,1,2,3,6,7,8,9]
 rear=np.array([a[0] for a in ends])
 proj=np.polyfit(np.array(front)[fit,0],rear[fit,0],1)
 err=np.polyval(proj,np.array(front)[:,0])-rear[:,0]
 assert max(abs(err[4:6]))<25
 # Fit the six K4 detents in board coordinates, with the row as local horizontal.
 row=np.array([(1418,858),(1290,855),(1150,850),(1036,845),(899,841),(763,839)])
 scale,dx=np.polyfit(row[:,0],[xy[0] for xy in p['K4']['pads'][:6]],1)
 slope,dy=np.polyfit(row[:,0],row[:,1],1)
 def xy(point):
  x,y=point
  return [round(float(x*scale+dx),2),round(float(190+scale*(y-slope*x-dy)),2)]
 for i,pair in enumerate(ends+[[[701,665],[694,725]]]):
  ref='R'+str(i+22) if i<10 else 'C22'
  part=p[ref]
  part['toneMount']=dict(pads=list(map(xy,pair)),rearPixels=pair)
  if i<10:part['toneMount'].update(frontHole=front[i],errorX=round(float(err[i]),2))
 routes=[]
 def trace(net,a,b,*turns):
  def end(pin):
   name,num=pin.split('.');i=int(num)-1
   assert p[name]['nets'][i]==net
   return p[name].get('toneMount',p[name])['pads'][i]
  routes.append(dict(board='R',net=net,pins=[a,b],points=[end(a),*map(xy,turns),end(b)],source='K4 rear photo, continuity unmeasured'))
 trace('F4','R28.1','R27.1')
 trace('F4','R27.1','R26.1')
 trace('F2','R25.1','R24.1')
 trace('F2','R24.1','R23.1')
 trace('F8','R30.1','R31.1')
 trace('F8','R31.1','R29.1')
 trace('T1','R26.2','R23.2',(1311,747),(1536,753),(1536,778))
 trace('T1','R23.2','R22.2')
 trace('T1','R23.2','K4.1',(1454,842))
 trace('T2','R24.2','K4.2',(1355,837),(1292,837))
 trace('T3','R29.2','R27.2',(878,731),(1248,741))
 trace('T3','R27.2','R25.2',(1265,821),(1348,824))
 trace('T3','R27.2','K4.3',(1212,832))
 trace('T5','R31.2','K4.5',(810,825),(839,843))
 trace('T6','R30.2','K4.4',(741,725),(839,730),(840,802),(978,809),(980,833))
 trace('T6','R28.2','K4.4',(1182,807),(1056,811))
 trace('T6','R30.2','K4.6')
 model['tonePhoto']=dict(front='主板正面右侧.png',rear='主板背面左侧 (2).png',routes=routes,
    mask=[185,40,725,184],detents=row.tolist(),frontXFit=proj.tolist(),boardFit=[scale,dx,slope,dy])
 # IC1 in the assembled board is rotated relative to sheet B.
 chip=[(1867,730),(1869,760),(1870,791),(1872,822),(1874,850),(1875,881),(1876,914),(1876,948),
       (1758,940),(1756,907),(1755,876),(1752,846),(1751,815),(1748,785),(1746,754),(1746,725)]
 p['IC1'].pop('photoOffset',None)
 p['IC1']['toneMount']=dict(pads=list(map(xy,chip)),rearPixels=chip,uncertain=[5,6],note='5、6 脚孔位可见，未确认焊锡。')
 for i,ref in enumerate(['R16','R43','C48','R32','R33','C23']):
  p[ref]['photoReference']=[690+i*78,-65]
 trace('F1','R22.1','IC1.14',(1672,648),(1705,704),(1705,767),(1720,781))
 trace('F2','R23.1','IC1.13',(1568,673),(1600,675),(1670,721),(1672,785),(1705,815))
 trace('F4','R26.1','IC1.12',(1317,690),(1578,700),(1640,740),(1642,810),(1680,846))
 trace('F8','R29.1','IC1.11',(889,705),(1555,724),(1611,764),(1612,823),(1653,873))
 f=np.array([[1189,810],[1174,995],[1274,998],[1286,813],*front[:3]])
 r=np.array([chip[i] for i in [0,7,8,15]]+[a[0] for a in ends[:3]])
 design=np.c_[f,np.ones(len(f))]
 A=np.linalg.lstsq(design,r,rcond=None)[0]
 residual=np.linalg.norm(design@A-r,axis=1)
 photo=model['tonePhoto']
 photo.update(mask=[185,40,907,183],icFront=f.tolist(),icRear=r.tolist(),frontToRear=A.tolist(),
              rmsPx=round(float(np.sqrt(np.mean(residual**2))),3))
 targets={'JP1':[(1965,708),(1705,705)],'JP2':[(1705,815),(1742,1067)],
          'JP3':[(1746,754),(1708,1116)],'JP4':[(2187,1016),(1775,1003)]}
 for j in model['jumpers']:
  if j['id'] not in targets:continue
  ends=targets[j['id']]
  old=j['points']
  rear=np.c_[j['pixels'],np.ones(len(old))]@A
  delta=ends-rear[[0,-1]]
  j['toneRearPixels']=ends
  j['residualPx']=np.round(np.linalg.norm(delta,axis=1),2).tolist()
  j['points']=[xy(q)+[pt[2]] for q,pt in zip(rear+np.linspace(*delta,len(old)),old)]
  j['confidence']='正反面配准的候选焊点，未测通断。'
  if j['id']=='JP3':j['confidence']+=' 芯片侧线端遮挡，按 15 脚附近估位，未确认共孔。'
