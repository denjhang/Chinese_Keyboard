groups=[[48,40,39,38,32,31,30,29,23,22,21],[47,46,45,37,36,28,27,26,20],[44,43,42,41,35,34,33,25,24,19],list(range(18,-1,-1))]
segments=[
 [[3.6,18],[3.6],[3.6],[6.8,20],[5.6],[5.6],[6.2],[6.2,39],[9.1],[10]],
 [[2.4],[2.4],[5.6,20],[3.9],[3.9,39],[6.8],[7.5],[6.8,47]],
 [[2.7],[3],[3],[4.7,18],[4.7],[4.7],[3.9,47],[8.2],[10,39]],
 [[x] for x in [3.6,3.6,3.9,4.3,4.3,4.7,5.1,5.1,5.6,5.6,6.2,6.8,6.8,7.5,7.5,8.2,9.1,9.1]]]
base=[20,22,30,39]
trim=[3.9,4.1,3.0,4.1]
assert sorted(sum(groups,[]))==list(range(49))
def chain(k):
    g=next(j for j,a in enumerate(groups) if k in a)
    assert len(segments[g])+1==len(groups[g])
    return [int(round(1000*x)) for x in [base[g],trim[g]]+sum(segments[g][:groups[g].index(k)],[])]
def setting(k):
    return 440*2**((k-33)/12),sum(chain(k))
def ladder(k,deck):
    vals=chain(k)
    parts=[f'Rtap{i} '+('b2' if i==0 else f'tap{i}')+f' tap{i+1} {v}' for i,v in enumerate(vals)]
    parts.append(f'Vkey{k+1} reg tap{len(vals)} 0')
    return deck.replace(f'R3 reg b2 {sum(vals)}','\n'.join(parts))
