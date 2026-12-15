from sweep import *
results=[]
for k in [18,33]:
    f,r=setting(k)
    s=circuit(r,k<19,duration=.65,full=True)
    path=root/f'long{k}.cir'
    reuse=path.exists() and path.read_text()==s and not os.getenv('JDQ49A_FRESH')
    path.write_text(s)
    for second in (False,True):
        name=root/f'long{k}-{int(second)}.json'
        if reuse and name.exists():result=json.loads(name.read_text())
        else:
            x=simulate(s,k<19,second,'y0 y1 y2 y3 out0 out1 out2 out3')
            t=x['time']
            assert t[-1]>.649 and np.all(np.diff(t)>=0)
            h=[hz(t,x['c'+str(i)],.15) for i in range(2,7 if k<19 else 9,2)]
            grid=np.arange(.15,.65,1/96000)
            rms=[float(np.std(np.interp(grid,t,x['y'+str(i)]))) for i in range(4)]
            result=dict(key=k+1,solver='LTspice' if second else 'ngspice',hz=h,rms=rms)
            name.write_text(json.dumps(result))
        print(result,flush=True)
        results.append(result)
    for attr,limit in [('hz',.01),('rms',.1)]:
        assert max(abs(np.array(results[-1][attr])/results[-2][attr]-1))<limit
(root/'long.json').write_text(json.dumps(results,indent=2))
