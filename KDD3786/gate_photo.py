"""Melody board between W4 and W2. Coordinates are native solder-side pixels."""
def attach_gate(model):
    parts=model['parts']
    def xy(px):
        x,y=px
        return [round(1555-(x-820)*355/347),round((y-1010+(x-820)*.017)*520/485)]
    # Pin order follows the electrical netlist. Use photo 22 for joints below red wire.
    pads={
        'C91':[(938,1134),(936,1061)],'R93':[(992,1151),(990,1059)],
        'Q92':[(1072,1156),(1033,1151),(1053,1114)],
        'R92':[(930,1209),(1031,1204)],'C92':[(1031,1299),(1031,1240)],
        'R91':[(890,1186),(890,1280)],'Q91':[(947,1334),(933,1302),(965,1302)],
        'R94':[(1031,1408),(1031,1321)],'R95':[(1090,1319),(1087,1227)],
        'C93':[(1065,1321),(1066,1376)],'R96':[(932,1441),(1015,1439)],
        'W4':[(800,1445),(835,1421),(801,1096)]}
    pin={}
    for ref,pts in pads.items():
        mapped=list(map(xy,pts))
        assert len(mapped)==len(parts[ref]['nets'])
        parts[ref]['gateMount']=dict(pads=mapped,rearPixels=pts)
        for i,pt in enumerate(mapped,1):pin[f'{ref}.{i}']=pt
    wire=next(w for w in model['wires'] if w['net']=='PLUCK')
    wire['M']=pin['@PLUCK']=xy((1076,1407))
    wire['observations']=[dict(file='节奏板-背面.png',frame=[2778,2084],M=[1076,1407],R=None)]
    wire['confidence']='蓝线在 9R3 旁连锡，照片 22、24、31 互证。局部坐标按 W4、W2 对齐。'
    routes=[]
    def link(a,b,*via):
        def net(k):
            if k=='@PLUCK':return 'PLUCK'
            ref,i=k.split('.')
            return parts[ref]['nets'][int(i)-1]
        assert net(a)==net(b)
        routes.append(dict(board='M',net=net(a),pins=[a,b],points=[pin[a],*map(xy,via),pin[b]],
            source='实拍铜箔判读，网络按 A。'+('共用供电箔，V8 / V9 待核。' if net(a)=='V8' else '未测通断。')))
    link('C91.2','R93.2',(936,1023),(990,1023))
    link('R93.2','Q92.3',(990,1023),(1053,1023))
    link('Q92.3','W4.3',(1053,1023),(801,1023))
    link('R91.2','Q91.2')
    link('Q91.3','R92.1')
    link('R92.1','C91.1')
    link('R93.1','Q92.2')
    link('Q92.2','R92.2')
    link('R92.2','C92.2')
    link('C92.1','R94.2')
    link('R94.1','@PLUCK')
    link('Q92.1','R95.2')
    link('R95.2','C93.1')
    link('Q91.1','R95.1',(962,1348),(1084,1348))
    link('C93.2','W4.2',(835,1385))
    link('R96.1','W4.1')
    model['gatePhoto']=dict(rear='节奏板-背面.png',front='节奏板-正面右侧.png',check='节奏板-红线.png',
        note='四推子旋律板，背照原幅 2778×2084。以 W4、W2 中心间距局部配准。红线下方由装壳照补读。9R5 与 9C3 相邻孔按铜箔推定。Q91 与 R95 共用供电箔，图 A 为 V8，图 B 为 V9，未测通断。区外延伸待核。',
        mask=[1240,0,1590,519],routes=routes)
