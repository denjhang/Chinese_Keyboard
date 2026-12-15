"""Local registration of the assembled 4017 area, separate from drawing B."""
import numpy as np

def attach(model):
    parts=model['parts']
    for i,ref in enumerate(['R51','C52','R63','R55','R56','Q51','LED1']):
        parts[ref]['photoReference']=[1490+i*78,-65]
    # Manual landmarks, relative to native (unscaled) inspection windows.
    F=np.array([1300,630])
    R=np.array([190,545])
    labels=['IC3.1','IC3.8','IC3.9','IC3.16','K3 upper lug','K3 lower lug','2D1 A','2D1 K']
    front=np.array([[318,371],[313,577],[429,579],[428,370],[492,369],[491,484],[465,518],[463,665]])+F
    back=np.array([[988,325],[979,519],[870,517],[878,321],[813,320],[807,424],[838,456],[834,587]])+R
    def affine(x,y):
        return np.linalg.lstsq(np.c_[x,np.ones(len(x))],y,rcond=None)[0]
    def transform(p,m):
        return np.r_[p,1]@m
    fb=affine(front,back)
    errors=[float(np.linalg.norm(transform(x,fb)-y)) for x,y in zip(front,back)]
    # 19 CAD units per pin pitch, local origin at IC3. Front marker is pin 1.
    chip=[[1637,267-19*i] for i in range(8)]+[[1580,134+19*i] for i in range(8)]
    toboard=affine(back[:4],np.array(chip)[[0,7,8,15]])
    def board(p):
        return transform(np.array(p)+R,toboard).round(2).tolist()
    def fp(ref,xy,note,**kwargs):
        assert len(xy)==len(parts[ref]['nets'])
        parts[ref]['photoFootprint']=dict(pads=list(map(board,xy)),rearPixels=(np.array(xy)+R).tolist(),note=note,**kwargs)
    ic=[[988,325],[986,353],[984,382],[983,410],[982,438],[981,463],[980,491],[979,519],
        [870,517],[872,490],[873,461],[875,434],[877,409],[879,383],[881,354],[878,321]]
    fp('IC3',ic,'实拍 MC14017BCP，按管身圆点标定第 1 脚。芯片在实拍版和图 B 中的方向不同。')
    fp('D51',[[838,456],[834,587]],'实拍 2D1，靠芯片一端与 IC3 第 10 脚相邻，网络待实测。')
    def rc(x,y):return [x+900,y+165]
    fp('D52',[rc(343,236),rc(339,372)],'正面 2D2，背面上端沿铜箔至 IC3.3，下端接 DOWN 待测。')
    rows=[
        (130,141,178,141,396,236,394,371,615,105,761,104),
        (129,216,178,216,448,237,446,372,614,158,761,158),
        (125,265,176,270,499,238,499,373,614,214,762,214),
        (125,325,174,326,552,238,552,373,615,268,762,268)]
    for i,row in enumerate(rows):
        for j,(kind,label) in enumerate([('CT','电解电容'),('RT',f'2R{i+5} 10 kΩ'),('DT',f'2D{i+3} 2CK44')]):
            x,y,u,v=row[4*j:4*j+4]
            fp(kind+str(i),[rc(x,y),rc(u,v)],f'正面 {label}，背面按 IC3 第 {(2,4,5,7)[i]} 脚追踪。极性和通断待实测。')
    xs=[710,594,483,374,261,150]
    pads=[[x,396] for x in xs]+[[772,395],[774,345],[591,345],[711,345]]
    extra=[[x,345] for x in [98,157,267,380,482]]+[[96,396]]
    fp('K3',pads,'实拍背面两排 16 孔。上排左侧 4 孔与下排最左孔未见焊锡。端子功能依图 A 与可见铜箔推定，滑片内部结构为示意。',
       origin=board([435,371]),lands=[[43,19]]*10,
       detents=[board(p)[0] for p in pads[:6]],
       extra=[dict(xy=board(pt),rear=(R+pt).tolist(),net='S1' if i==4 else None) for i,pt in enumerate(extra)])
    # In the oblique view the wire starting higher passes behind the lower one.
    # The endpoint near pin 16 remains occluded; keep it as an estimate.
    links={j['id']:j for j in model['jumpers']}
    for name,xy in [('JP6',[[446,101],[424,109],[407,207],[419,301],[448,361]]),
                    ('JP7',[[474,174],[452,172],[435,247],[442,342],[470,451]])]:
        j=links[name]
        j['pixels']=(F+xy).tolist()
        j['points']=[[0,0,h] for h in ([6,23,29,20,6] if name=='JP6' else [6,19,25,20,6])]
        j['other'].append('主板正面右侧.png')
    for name,pair in {'JP5':[[936,53],[925,292]],'JP6':[[885,81],None],
                      'JP7':[[852,143],[840,394]],'JP10':[[804,54],[795,160]],
                      'JP8':[rc(269,20),rc(255,373)],'JP9':[rc(313,137),rc(311,416)]}.items():
        j=links[name]
        j['rearPixels']=[(R+p).tolist() if p else None for p in pair]
        j['residualPx']=[]
        for i,px in enumerate(j['pixels']):
            est=transform(px,fb)
            j['points'][i][:2]=board(est-R)
            if i in (0,len(j['pixels'])-1):
                pad=j['rearPixels'][0 if i==0 else 1]
                j['residualPx'].append(round(float(np.linalg.norm(est-pad)),2) if pad else None)
                if pad:j['points'][i][:2]=board(np.array(pad)-R)
        j['confidence']='正反面局部配准，网络未测。'+('靠 IC3 第 16 脚的线头被遮挡，未确认独立孔。' if name=='JP6' else '两端按背面候选焊点定位。')
    # Independent local check. Neither jumper contributes to the fit.
    localFront=np.array([[513,339],[506,482],[458,336],[452,480],[405,335],[396,479],
                         [353,333],[343,479],[299,331],[290,478],[242,190],[231,365]])+[830,735]
    def native(ref):return parts[ref]['photoFootprint']['rearPixels']
    localRear=np.array([p for ref in ['D52','RT0','RT1','RT2','RT3'] for p in native(ref)]+[native('DT0')[0],native('DT3')[0]])
    local=affine(localFront,localRear)
    for name in ['JP8','JP9']:
        j=links[name]
        j['localResidualPx']=[round(float(np.linalg.norm(transform(j['pixels'][i],local)-j['rearPixels'][i])),2) for i in (0,-1)]
        j['confidence']+=' 用周围 12 个元件引脚独立复核，两端偏差 %s px。'%j['localResidualPx']
    routes=[]
    via=[635,290]
    def trace(net,a,b,*points):
        def end(pin):
            ref,k=pin.split('.')
            if ref=='K3' and k=='AUX':return parts[ref]['photoFootprint']['extra'][4]['xy']
            if pin=='K3.VIA':return board(via)
            if ref in links:return links[ref]['points'][-1][:2]
            assert parts[ref]['nets'][int(k)-1]==net
            return parts[ref]['photoFootprint']['pads'][int(k)-1]
        routes.append(dict(net=net,board='R',pins=[a,b],points=[end(a),*map(board,points),end(b)],
            source='主板背面右侧 · 照片描线候选，未测通断'))
    trace('S1','K3.AUX','K3.9')
    trace('S1','K3.9','IC3.2',[612,318],[680,318],[687,242],[1017,242],[1017,320])
    trace('S2','K3.10','IC3.4',[717,285],[737,261],[956,261],[956,409])
    trace('S2','K3.6','K3.VIA',[191,396],[198,321],[564,321],[611,292])
    trace('RESET','K3.7','IC3.15',[843,355])
    trace('G','K3.8','JP5.2',[777,286],[907,286])
    trace('S8','K3.2','K3.1')
    trace('S8','K3.1','IC3.9',[710,450],[804,450],[804,496],[841,496])
    trace('S4','K3.4','K3.3')
    trace('S4','K3.3','IC3.10',[508,396],[508,424],[680,424],[680,475],[779,475],[779,518],[816,518],[854,546],[916,546],[916,490])
    trace('S4','D51.1','IC3.10')
    trace('CLK3','JP7.2','IC3.14')
    trace('S0','IC3.3','D52.1',rc(112,188),rc(132,177),rc(210,177),rc(229,235))
    tails=[[(230,148),(247,199),(392,199)],[(199,216),(216,276),(448,276)],
           [(207,304),(498,304)],[(553,332)]]
    branches=[[(442,140),(562,140),(585,131)],[(478,168),(583,168)],[(499,196),(584,196)],[]]
    for i,pin in enumerate([2,4,5,7]):
        ct,rt,dt,net=[k+str(i) for k in ('CT','RT','DT','P')]
        trace(parts[ct]['nets'][0],f'IC3.{pin}',ct+'.1')
        trace(net,ct+'.2',rt+'.1',*(rc(*p) for p in tails[i]))
        trace(net,rt+'.1',dt+'.1',*(rc(*p) for p in branches[i]))
        if i:
            trace('G',f'RT{i-1}.2',rt+'.2')
            trace('TRIG',f'DT{i-1}.2',dt+'.2')
    model['rhythmPhoto']=dict(front='主板-正面左侧.png',rear='主板背面右侧.png',
        triggerCheck=dict(front=localFront.tolist(),rear=localRear.tolist(),matrix=local.tolist()),
        landmarks=[dict(label=n,front=x.tolist(),rear=y.tolist(),error=round(e,3)) for n,x,y,e in zip(labels,front,back,errors)],
        frontToRear=fb.tolist(),rearToBoard=toboard.tolist(),rmsPx=round(float(np.sqrt(np.mean(np.square(errors)))),3),
        via=dict(xy=board(via),pixel=(R+via).tolist(),note='K3 第六档候选走线至开关下方焊点。至 S2 的后续连接未确认。'),
        mask=[1135,104,2006,332],routes=routes)
