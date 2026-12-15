from measure import *
import csv
from cross import dialect
def publish():
    rows=[];bank=[];fit=[];res=[];freq=[]
    anchors=[1,5,9,13,17,21,25,29,32]
    for k in range(1,33):
        for i in range(5):
            s=path(k,i)
            p=name(s)
            x=np.load(p)
            assert np.all(np.diff(x['time'])>=0)
            f,d,err,r,y=extract(x,i)
            assert err<1 and y.std()>.01,(k,i,err)
            hz=f[int(np.log2(d))]
            row=dict(key=k,voice=i+1,master=f[0],div2=f[1],div4=f[2],div8=f[3],worstPeriodPct=err,hz=hz,windowRms=r,acRms=y.std())
            q=name(dialect(s))
            if q.exists():
                g,_,le,lr,ly=extract(np.load(q),i)
                row.update(ltMaster=g[0],ltDiv2=g[1],ltDiv4=g[2],ltDiv8=g[3],ltPeriodPct=le,ltRms=ly.std(),ltWindowRms=lr,
                           freqPct=max(abs(np.array(g)/f-1))*100,rmsPct=abs(ly.std()/y.std()-1)*100)
            rows.append(row)
            data=[round(float(n),6) for n in y]
            bank.append([hz,data])
            if k in anchors:
                fit.append([k,i,data])
                if i==1:
                    res.append(sum(ladder[:32-k])/1000)
                    freq.append(1e6/f[0])
    coeff=np.polynomial.polynomial.polyfit(res,freq,3).tolist()
    def write(file,obj,var):
        Path(file).write_text('globalThis.'+var+'='+json.dumps(obj,separators=(',',':'))+';\n')
    write('reference-bank.js',bank,'ngBank')
    write('calibration.js',dict(coeff=coeff,ladder=ladder,anchors=anchors,fit=fit,div=[4,2,8,4,4]),'params33')
    write('template.js',path(17,1),'template33')
    Path('JDQ33.cir').write_text(path(17,1))
    with open('measurements.csv','w',newline='') as h:
        w=csv.DictWriter(h,fieldnames=list(dict.fromkeys(k for r in rows for k in r)))
        w.writeheader();w.writerows(rows)
    print('max divider error',max(r['worstPeriodPct'] for r in rows))
    print('LT paths',sum('ltRms' in r for r in rows))
if __name__=='__main__':publish()
