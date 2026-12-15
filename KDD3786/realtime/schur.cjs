/* Generate a Schur complement for a fixed graph, never fixed component values.
 * The original passive tangent is stamped at saved[]. Only nodes without a
 * nonlinear terminal are eliminated. A final full residual verifies recovery. */
const fs=require('node:fs'),{circuitPlan}=require('./compile')
const data=require('../KDD3786.json'),solver=require('../transient')
const board=circuitPlan(data,{speaker:'shared'},solver),n=board.outer.length
const graph=Array.from({length:n},()=>new Set()),keep=new Set()
function connect(a,b){
 if(a<n&&b<n&&a!==b){graph[a].add(b);graph[b].add(a)}
}
for(const supplyB of [false]){
 const p=circuitPlan(data,{supplyB,speaker:'shared'},solver)
 if(p.outer.join()!==board.outer.join())throw Error('Different node order')
 for(const [fast,t,a,b,c] of p.components){
  if(fast)continue
  if(t<2)connect(a,b)
  else for(const i of [a,b,c])if(i<n)keep.add(i)
 }
 connect(p.setup[3],n)
 for(const pin of p.pins.slice(0,19))connect(pin,p.pins[19])
}
const ports=board.speakers.flatMap(s=>s.slice(0,2))
for(const i of ports)for(const j of ports)connect(i,j)
const source=graph.map(s=>new Set(s))
const active=[...keep].sort((a,b)=>a-b),passive=[],pre=[],reverse=[],store=[],restore=[],solve=[],back=[]
const A=(i,k)=>'a['+i+']['+k+']',B=i=>'rhs['+i+']'
const list=s=>[...s].sort((a,b)=>a-b)
const choose=filter=>graph.reduce((best,s,i)=>s&&filter(i)&&(best<0||s.size<graph[best].size)?i:best,-1)
function eliminate(i,linear){
 const rows=list(graph[i]),op=linear?pre:solve
 op.push('{double d=1/'+A(i,i)+';')
 for(const k of rows){
  op.push('{double f='+A(k,i)+'*d;'+B(k)+'-=f*'+B(i)+';')
  for(const l of rows){
   if(k!==l&&!graph[k].has(l)){
    op.push(A(k,l)+'=0;')
    graph[k].add(l)
   }
   op.push(A(k,l)+'-=f*'+A(i,l)+';')
  }
  op.push('}')
  graph[k].delete(i)
 }
 op.push('}')
 const expr='('+B(i)+rows.map(k=>'-'+A(i,k)+'*'+B(k)).join('')+')/'+A(i,i)
 if(linear){
  passive.push(i)
  reverse.unshift(B(i)+'='+expr+';x['+i+']=saved['+i+']+'+B(i)+';')
 }else back.unshift(B(i)+'='+expr+';')
 graph[i]=null
}
while(passive.length<n-keep.size)eliminate(choose(i=>!keep.has(i)),true)
let slot=0
for(const i of active){
 let expr='cache['+slot+']'
 store.push(expr+'='+B(i)+';')
 slot++
 for(const j of [i,...list(graph[i])]){
  const field='cache['+(slot++)+']'
  store.push(field+'='+A(i,j)+';')
  restore.push(A(i,j)+'='+field+';')
  expr+='-'+field+'*(x['+j+']-saved['+j+'])'
 }
 restore.push(B(i)+'='+expr+';')
}
for(const p of board.components){
 const [fast,t,a,b,c]=p
 if(fast||t<2)continue
 connect(a,b);connect(a,c);connect(b,c)
}
for(const i of active)for(const j of graph[i]){
 if(!store.some(x=>x.endsWith('='+A(i,j)+';')))restore.push(A(i,j)+'=0;')
}
for(const i of passive){
 store.push('cache['+slot+']='+B(i)+';')
 reverse.unshift(B(i)+'=cache['+slot+'];')
 slot++
 restore.push(B(i)+'=0;')
}
for(const i of active)reverse.unshift(B(i)+'=x['+i+']-saved['+i+'];')
for(let k=0;k<active.length;k++)eliminate(choose(()=>true),false)
const clear=[]
for(let i=0;i<n;i++)for(const k of source[i])clear.push(A(i,k)+'=0;')
const body=(name,ops)=>'__attribute__((noinline)) void '+name+'(){if constexpr(N==192){\n'+ops.join('\n')+'\n}}'
const portCheck=board.speakers.map(([a,b],k)=>'(speakers['+k+'].a=='+a+'&&speakers['+k+'].b=='+b+')').join('&&')
fs.writeFileSync(__dirname+'/schur.inc',['double cache['+slot+'];','bool compatiblePorts(){return !ns||(ns==2&&'+portCheck+');}',body('clearLinear',clear),body('reduceLinear',pre.concat(store)),body('restoreLinear',restore),body('solveReduced',solve.concat(back)),body('recoverLinear',reverse)].join('\n')+'\n')
console.log({active:active.length,passive:passive.length,slot})
