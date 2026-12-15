// Only for reproducing the pre-K4 sparse-kernel benchmarks. Both archived
// binaries were specialized for the old nine-branch switch graph.
const data=structuredClone(require('../KDD3786.json'))
data.parts.R63.nets=['TEMPO','TP2']
data.parts.C52.nets[0]=data.parts.IC3.nets[13]='TEMPO'
data.parts.K4.contacts=[...Array.from({length:6},(_,j)=>[6,j,[j]]),[7,6,[5]],[10,8,[0,1,3,4,5]],[10,9,[2]]]
module.exports=data
