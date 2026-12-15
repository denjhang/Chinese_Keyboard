// Topology-specific sparse kernels. No component values or waveforms embedded.
// A mismatch at setup always selects the generic sparse solver instead.
const fs=require('fs'),{circuitPlan}=require('./compile'),data=require('../KDD3786.json'),transient=require('../transient')
const strategy=process.argv[2]||'matrix'
if(!['matrix','fill','all'].includes(strategy))throw Error('matrix | fill | all')
function specialize(fast,alternate=false,air=false){
 const plan=circuitPlan(data,air?{speaker:'shared',supplyB:alternate}:alternate?(fast?{feedback2A:true}:{supplyB:true}):{},transient)
 const n=fast?6:plan.setup[0]
 const adj=Array.from({length:n},()=>new Set())
 const directed=(a,b)=>{if(a<n&&b<n&&a!==b)adj[a].add(b)}
 const edges=(a,b)=>{directed(a,b);directed(b,a)}
 const parts=plan.components.filter(e=>e[0]===fast)
 const resist=parts.filter(e=>e[1]===0).map(e=>e.slice(2,4))
 const caps=parts.filter(e=>e[1]===1).map(e=>e.slice(2,4))
 const junc=parts.filter(e=>e[1]===2).map(e=>e.slice(2,5))
 const gates=parts.filter(e=>e[1]===3).map(e=>e.slice(2,5))
 if(fast)resist.unshift([2,6])
 else{
  resist.unshift([plan.setup[3],n])
  for(const pin of plan.pins.slice(0,19))resist.push([pin,plan.pins[19]],[pin,n])
 }
 let code=[],check=[`n==${n}`],zero=[],forward=[],back=[],stamp=[]
 for(const [array,rows,fields,len] of [['r',resist,'ab','nr'],['cap',caps,'ab','nc'],['j',junc,'abc','nj'],['inv',gates,'abp','ng']]){
  check.push(len+'=='+rows.length)
  rows.forEach(([a,b,c],i)=>{
   if(array==='inv'){directed(b,a);directed(b,c)}
   else edges(a,b)
   if(array==='j'){directed(c,a);directed(c,b)}
   const ref=array+'['+i+']'
   ;[a,b,c].forEach((k,j)=>{if(k!==undefined)check.push(ref+'.'+fields[j]+'=='+k)})
   if(array==='r'||array==='cap'){
    const g=ref+'.g',offset=array==='cap'?'+'+ref+'.offset':''
    const line=[`double i=${g}*(x[${a}]-x[${b}])${offset};`]
    if(a<n||fast&&a>n)line.push(`rhs[${a}]-=i;`)
    if(b<n||fast&&b>n)line.push(`rhs[${b}]+=i;`)
    if(a<n)line.push(`a[${a}][${a}]+=${g};`)
    if(b<n)line.push(`a[${b}][${b}]+=${g};`)
    if(a<n&&b<n)line.push(`a[${a}][${b}]-=${g};a[${b}][${a}]-=${g};`)
    stamp.push((array==='cap'?'if(dt)':'')+'{'+line.join('')+'}')
   }
  })
 }
 // The two driver ports add all four cross-admittance products.
 if(air){
  const [l,r]=plan.speakers.map(s=>s.slice(0,2))
  check.push('ns==2')
  ;[l,r].forEach(([a,b],k)=>check.push('speakers['+k+'].a=='+a,'speakers['+k+'].b=='+b))
  for(const i of l)for(const j of r)edges(i,j)
 }
 // The Jacobian of controlled sources is not symmetric. Keep the same
 // pivot order while emitting only reachable row/column products.
 // Experimental fill/all kernels allocate Schur fill in local variables.
 // The baseline matrix strategy retains the original zeroing and stores.
 const pattern=adj.map(s=>new Set(s))
 const locals=new Map()
 function entry(i,k){
  const source='a['+i+']['+k+']'
  const stamped=i===k||pattern[i].has(k)
  if(strategy==='matrix'||strategy==='fill'&&stamped)return source
  const name='v'+i+'_'+k
  if(!locals.has(name))locals.set(name,'double '+name+'='+(stamped?source:'0')+';')
  return name
 }
 const sym=adj.map(s=>new Set(s))
 for(const [a,,c] of gates)if(a<n&&c<n&&a!==c){sym[a].add(c);sym[c].add(a)}
 adj.forEach((s,i)=>s.forEach(j=>sym[j].add(i)))
 for(let z=0;z<n;z++){
  let i=-1
  for(let k=0;k<n;k++)if(sym[k]&&(i<0||sym[k].size<sym[i].size))i=k
  // Preserve the original generic elimination order for previously
  // unspecialized variants, including floating point back substitution.
  if(alternate||air)i=z
  let cols=[...adj[i]].sort((a,b)=>a-b)
  let rows=[...sym[i]].filter(k=>adj[k].has(i)).sort((a,b)=>a-b)
  for(const k of sym[i]){
   for(const l of sym[i])if(k!==l)sym[k].add(l)
   sym[k].delete(i)
  }
  sym[i]=null
  zero.push(`a[${i}][${i}]=1e-9;rhs[${i}]=ext[${i}]-x[${i}]*1e-9;`)
  forward.push(`{double d=1/a[${i}][${i}];`)
  for(const k of cols)if(strategy==='matrix'||pattern[i].has(k))zero.push(`a[${i}][${k}]=0;`)
  for(let k of rows){
   if(strategy==='matrix'||pattern[k].has(i))zero.push(`a[${k}][${i}]=0;`)
   forward.push(`{double f=a[${k}][${i}]*d;rhs[${k}]-=f*rhs[${i}];`)
   for(let l of cols){
    directed(k,l)
    forward.push(`a[${k}][${l}]-=f*a[${i}][${l}];`)
   }
   forward.push('}')
   adj[k].delete(i)
  }
  forward.push('}')
  back.unshift(`rhs[${i}]=(rhs[${i}]${cols.map(k=>'-a['+i+']['+k+']*rhs['+k+']').join('')})/a[${i}][${i}];`)
  adj[i]=null
 }
 const ops=forward.concat(back).join('\n').replace(/a\[(\d+)\]\[(\d+)\]/g,(_,i,k)=>entry(+i,+k))
 const condition='if constexpr(N=='+(fast?9:192)+')'
 return {matches:condition+'{'+check.map(c=>'if(!('+c+'))return false;').join('\n')+'return true;}',
 stamp:condition+'{'+zero.concat(stamp).join('\n')+'}',solve:condition+'{'+[...locals.values()].join('\n')+ops+'}'}
}
const src=[specialize(0),specialize(1)],alt=[specialize(0,true),specialize(1,true)]
function emit(group,suffix){
 return ['matches','stamp','solve'].map((k,i)=>'__attribute__((noinline)) '+['bool matches','void stamp','void solve'][i]+suffix+(i===1?'(double dt)':'()')+'{\n'+group.map(s=>s[k]).join('\n')+(i?'':'return false;')+'\n}').join('\n')
}
fs.writeFileSync(__dirname+'/kernels.inc','// Generated by specialize.cjs. Regenerate when topology changes.\n'+
 emit(src,'')+'\n'+emit(alt,'Alt')+'\n'+emit([specialize(0,false,true)],'Air')+'\n'+emit([specialize(0,true,true)],'AirAlt')+'\n')

