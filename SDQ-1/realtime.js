// SDQ-1 adapter. Physical component values come from this model, not the kernel.
function sdqRealtime(p,key,flute,volume,model){
 const {v,chain,lfo}=model.solve(p,key,flute)
 const pair=(r1,r2,c1,c2,rc1,rc2)=>[r1,r2,c1,c2,rc1,rc2,v,p.vbe,p.sat]
 // Global reduced-model corrections, fitted to ngspice (not per-note tuning).
 // Account for switching and base loading omitted from the two-state timers.
 const timers=[pair(.962*p.r2,.962*(p.r4+p.r9),p.c1,p.c2,p.r1,p.r3),
    pair(.987*(p.r6+p.rw1+chain+p.contact),.962*(p.r7+p.rw2),p.c3,p.c4,p.r5,p.r8)]
 const stages=[[p.r11,p.r14,p.r12,p.r13,p.r15,p.c6,p.c7,p.c8,0],
   [p.r19,p.r16,p.r18,p.r17,p.r20,p.c9,p.c12,p.c11,p.c10]]
 let rise=v-p.sat,source,high
 const dividers=stages.map(([rc,opp,rbase,other,feed,cin,cf,co,shunt],index)=>{
   const g=1/feed+1/opp+1/(rc+rbase)
   const bus=(p.supply/feed+p.sat/opp+p.vbe/(rc+rbase))/g
   const hi=bus-rc*(bus-p.vbe)/(rc+rbase)
   const r=rc+1/(1/feed+1/opp)
   if(index===(flute?0:1)){source=r*rbase/(r+rbase);high=hi}
   const delay=(cin+shunt)/g
   const kick=rise*cin/(cin+shunt+cf+co+40e-12)*delay/(delay+rc*cf)
   rise=hi-p.sat
   return [(cf*rbase+co*other)/2,(p.vbe-p.sat)/kick]
 })
 const w=Math.max(.000001,Math.min(.999999,volume))
 return {nodes:5,os:4,timers,dividers,
   parts:[['V',0,-1,0],['R',0,1,source],['R',1,2,p.r21],['R',2,3,p.w1*(1-w)],
          ['R',3,-1,p.w1*w],['R',3,4,p.r22]],
   route:[0,flute?0:1,p.sat,high,p.depth*(v-p.sat)*p.r9/(p.r4+p.r9),p.r9*p.c5,lfo.b*lfo.hz],
   // Driver BG9 has its own effective base clamp under W1 loading.
   output:[4,p.vbe+.037,p.sat,p.beta,p.beta10,p.beta11,p.supply,p.r23,p.load,p.c13]}
}
if(typeof module!=='undefined')module.exports=sdqRealtime

