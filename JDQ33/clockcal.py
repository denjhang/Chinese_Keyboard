from rhythm import *
for cap in [10,15,20]:
 for r in [40,70,100]:
    a=simulate(clock(4,r,4,'500u').replace('10u\nQ1',f'{cap}u\nQ1'),'heavy weak c2')
    times=sorted([*events(a,'heavy',3,True),*events(a,'weak',3,True)])
    print(cap,r,np.round(times[:4],4),60/np.median(np.diff(times)),events(a,'heavy',3)[0]-times[0],flush=True)
