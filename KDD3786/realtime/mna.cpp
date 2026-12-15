// Freestanding C++17. Nodes [0,n) are unknowns and nodes [n,capacity)
// are fixed ports. An accepted substep alone can change capacitor state.
#define IMPORT(fn) extern "C" __attribute__((import_module("env"),import_name(#fn))) double fn(double);
IMPORT(exp)
IMPORT(log)
IMPORT(tanh)
inline double absd(double x){return __builtin_fabs(x);}
inline double maxd(double a,double b){return a>b?a:b;}
struct R {int a,b;double g;};
struct C {int a,b;double f,r,v,i;bool wave;double g,offset;};
// Integral of Cjc/Cjc0 with continuous forward tangent above FC*VJC.
// Defaults of the ngspice BJT card (VJC=.75 V, MJC=.33, FC=.5).
inline double bcCharge(double v,double &slope){
 const double d=maxd(v-.375,0),u=1-(v-d)/.75;
 const double c=exp(-.33*log(u));
 slope=c*(1+.33*d/.375);
 return .75*(1-u*c)/.67+c*d*(1+.165*d/.375);
}
struct Junction {int a,b,c; double is,vt,s,alpha,bv,lim;};
inline double junctionCurrent(const Junction& e,double z,double y){
 // Avalanche is an added exponential. Its IBV is not a saturation current.
 return e.s*(y*(1+maxd(0,z-e.lim))-(e.bv?0:e.is));
}
struct NotGate {int a,b,p;double thr,g;};
// Moving coil, implicit midpoint. Fold the mechanical port into the
// electrical Norton branch on each Newton solve, including back EMF.
struct Driver {
 int a,b;
 double re,le,bl,mass,damp,k,area;
 double i,u,x,v,g,bias,freeU,mobility;
 void prepare(double h){
  if(!h){g=1/re;bias=0;return;}
  const double l=2*le/h,m=2*mass/h;
  mobility=1/(m+damp+k*h*.5);
  freeU=(m*u-k*x)*mobility;
  g=1/(re+l+bl*bl*mobility);
  bias=g*(v+2*(l*i-bl*freeU))-i;
 }
 void commit(double volts,double h){
  const double next=g*volts+bias;
  if(!h){u=0;x=bl*next/k;}
  else{
   const double mid=freeU+bl*mobility*(i+next)*.5;
   x+=h*mid;u=2*mid-u;
  }
  i=next;v=volts;
 }
};
template<int N,int M> struct System {
 int n,nr,nc,nj,ng,iters;
 int highZ,bcSlot;double previousQ;
 unsigned accepted;
 int track,trackedCap,watch;
 double floorDt,charge,square,maxCurrent,elapsed;
 R r[M];C cap[M];Junction j[M];NotGate inv[8];
 double x[N],saved[N],rhs[N],a[N][N],ext[N],cross[N],peak;
 bool graph[N][N];
 int len[N],u[N][N];
 bool specialized,alternate;
 bool localNewton;
 bool contactChanged;
 double lastZ[M];
 int ic[4],nic;
 Driver speakers[2];int ns;
 double mutualK,crossY,crossU;
 void preparePair(double h){
  auto &l=speakers[0],&r=speakers[1];
  if(!h){l.prepare(0);r.prepare(0);crossY=0;return;}
  const double a=2*l.mass/h+l.damp+l.k*h*.5,b=2*r.mass/h+r.damp+r.k*h*.5;
  const double c=mutualK*h*.5,det=a*b-c*c;
  l.mobility=b/det;r.mobility=a/det;crossU=-c/det;
  const double fl=2*l.mass*l.u/h-l.k*l.x-mutualK*r.x;
  const double fr=2*r.mass*r.u/h-r.k*r.x-mutualK*l.x;
  l.freeU=l.mobility*fl+crossU*fr;r.freeU=r.mobility*fr+crossU*fl;
  const double zl=l.re+2*l.le/h+l.bl*l.bl*l.mobility;
  const double zr=r.re+2*r.le/h+r.bl*r.bl*r.mobility;
  const double zc=l.bl*r.bl*crossU,d=zl*zr-zc*zc;
  l.g=zr/d;r.g=zl/d;crossY=-zc/d;
  const double vl=l.v+4*l.le*l.i/h-2*l.bl*l.freeU;
  const double vr=r.v+4*r.le*r.i/h-2*r.bl*r.freeU;
  l.bias=l.g*vl+crossY*vr-l.i;r.bias=r.g*vr+crossY*vl-r.i;
 }
 void commitPair(double h){
  auto &l=speakers[0],&r=speakers[1];
  const double vl=x[l.a]-x[l.b],vr=x[r.a]-x[r.b];
  const double il=l.g*vl+crossY*vr+l.bias,ir=r.g*vr+crossY*vl+r.bias;
  if(h){
   const double fl=l.bl*(il+l.i)*.5,fr=r.bl*(ir+r.i)*.5;
   const double ul=l.freeU+l.mobility*fl+crossU*fr,ur=r.freeU+r.mobility*fr+crossU*fl;
   l.x+=h*ul;r.x+=h*ur;l.u=2*ul-l.u;r.u=2*ur-r.u;
  }else{
   const double det=l.k*r.k-mutualK*mutualK;
   l.x=(r.k*l.bl*il-mutualK*r.bl*ir)/det;
   r.x=(l.k*r.bl*ir-mutualK*l.bl*il)/det;
   l.u=r.u=0;
  }
  l.v=vl;r.v=vr;l.i=il;r.i=ir;
 }
#ifdef STUDY_SCHUR
 bool schur;
#else
 static constexpr bool schur=false;
#endif
 #include "schur.inc"
 #include "kernels.inc"
 void setup(int count){
  n=count;nr=nc=nj=ng=iters=nic=ns=0;peak=0;accepted=0;
  localNewton=false;
#ifdef STUDY_SCHUR
  schur=false;
#endif
  mutualK=0;
  contactChanged=false;
  track=-1;floorDt=charge=square=maxCurrent=elapsed=0;
  for(int k=0;k<N;k++){
   x[k]=ext[k]=cross[k]=0;
   for(int l=0;l<N;l++)graph[k][l]=false;
  }
 }
 void edge(int p,int q){if(p<n&&q<n&&p!=q)graph[p][q]=graph[q][p]=true;}
 int element(int kind,int p,int q,int z,double g,double h,double s,double t,double bv){
  if(p<0||p>=N||q<0||q>=N||z<0||z>=N)return -1;
  edge(p,q);
  if(kind==0&&nr<M){r[nr]={p,q,g};return nr++;}
  if(kind==1&&nc<M){cap[nc]={p,q,g,h,0,0,s>0};return nc++;}
  edge(q,z);edge(p,z);
  if(kind==2&&nj<M){j[nj]={p,q,z,g,h,s,t,bv,log(.1/g)};return nj++;}
  if(kind==3&&ng<8){inv[ng]={p,q,z,g,h};return ng++;}
  return -1;
 }
 void prepare(){
  specialized=mutualK?matchesAir():matches();
  alternate=!specialized&&(mutualK?matchesAirAlt():matchesAlt());
  specialized=specialized||alternate;
  for(int i=0;i<n;i++){
   len[i]=0;
   for(int k=i+1;k<n;k++)if(graph[i][k])u[i][len[i]++]=k;
   for(int k=0;k<len[i];k++)for(int l=0;l<k;l++)edge(u[i][k],u[i][l]);
  }
 }
 void branch(int p,int q,double g,double offset=0){
  double i=g*(x[p]-x[q])+offset;
  rhs[p]-=i;rhs[q]+=i;
  a[p][p]+=g;a[q][q]+=g;a[p][q]-=g;a[q][p]-=g;
 }
 bool step(double dt,int depth=0){
  if(mutualK)preparePair(dt);
  else for(int k=0;k<ns;k++)speakers[k].prepare(dt);
  for(int i=0;i<n;i++)saved[i]=x[i];
  if(dt)for(int k=0;k<nc;k++){
   auto &e=cap[k];
   const double rc=dt/(e.f*(e.wave?2:1));
   e.g=1/(rc+e.r);e.offset=-e.g*(e.v+(e.wave?rc*e.i:0));
  }
  if(dt&&bcSlot>=0){
   auto &e=cap[bcSlot];double slope;
   previousQ=bcCharge(e.v,slope);e.g=e.offset=0;
  }
  bool reducing=N==192 && schur && dt && specialized && !alternate && compatiblePorts();
  // A contact can connect previously isolated capacitors with an abrupt
  // voltage difference. Allow the damped Newton steps to finish at this edge.
  for(int iter=0;iter<(dt&&!contactChanged?15:60);iter++){
   iters++;
   for(int i=n;i<N;i++)rhs[i]=0;
   if(reducing&&iter)restoreLinear();
   else{
   if(reducing)clearLinear();
   if(specialized&&mutualK){if(alternate)stampAirAlt(dt);else stampAir(dt);}
   else if(specialized){if(alternate)stampAlt(dt);else stamp(dt);}
   else{
   for(int i=0;i<n;i++){
    a[i][i]=1e-9;rhs[i]=ext[i]-x[i]*1e-9;
    for(int k=0;k<len[i];k++){int l=u[i][k];a[i][l]=a[l][i]=0;}
   }
   for(int k=0;k<nr;k++){auto &e=r[k];branch(e.a,e.b,e.g);}
   if(dt)for(int k=0;k<nc;k++){
    auto &e=cap[k];
    branch(e.a,e.b,e.g,e.offset);
   }
   }
   for(int k=0;k<ns;k++){
    auto &s=speakers[k];
    if(mutualK){
     auto &o=speakers[1-k];
     branch(s.a,s.b,s.g,s.bias+crossY*(x[o.a]-x[o.b]));
     a[s.a][o.a]+=crossY;a[s.a][o.b]-=crossY;
     a[s.b][o.a]-=crossY;a[s.b][o.b]+=crossY;
    }else branch(s.a,s.b,s.g,s.bias);
   }
   // The collector floats when both steering diodes and Q43 cut off.
   // Replace the ordinary 1 nS stabilizer by a 3 pS numerical shunt.
   if(highZ>=0){
    a[highZ][highZ]-=1e-9-3e-12;
    rhs[highZ]+=x[highZ]*(1e-9-3e-12);
   }
   if(reducing){reduceLinear();restoreLinear();}
   }
   if(dt&&bcSlot>=0){
    auto &e=cap[bcSlot];double slope,v=x[e.a]-x[e.b];
    double dq=bcCharge(v,slope)-previousQ;
    branch(e.a,e.b,e.f*slope/dt,e.f*(dq-v*slope)/dt);
   }
   for(int k=0;k<ng;k++){
    auto &e=inv[k];double v=x[e.p],z=tanh(2*(x[e.a]-e.thr*v)),f=(1-z)*.5;
    double g=e.g*v*(1-z*z);
    branch(e.b,n,e.g,-e.g*v*f);
    a[e.b][e.a]+=g;a[e.b][e.p]-=e.g*f+g*e.thr;
   }
   bool limited=false;
   for(int k=0;k<nj;k++){
    auto &e=j[k];int p=e.a,q=e.b,c=e.c;
    double z=(e.s*(x[p]-x[q])-e.bv)/e.vt;
    const double trial=z;
    if(localNewton&&dt){
     if(iter&&z>e.lim-10&&z>lastZ[k]+2){
      double base=maxd(e.lim-10,lastZ[k]);
      if(z>base+2){z=base+log(1+z-base);limited=true;}
     }
     lastZ[k]=z;
    }
    // Below the existing exponential cutoff the derivative is exactly
    // zero. Keep the reverse saturation current in the KCL residual.
    if(z < -35){
     if(e.bv)continue;
     const double i=-e.s*e.is;
     rhs[p]-=i*(1-e.alpha);rhs[q]+=i;rhs[c]-=i*e.alpha;
     continue;
    }
    double y=e.is*exp(z>e.lim?e.lim:z);
    double g=y/e.vt,i=junctionCurrent(e,z,y);
    // Stamp the tangent at the limited junction voltage, evaluated at
    // the actual trial voltage. Never accept a limited residual.
    if(z!=trial)i+=e.s*y*(trial-z);
    rhs[p]-=i*(1-e.alpha);rhs[q]+=i;rhs[c]-=i*e.alpha;
    a[p][p]+=g*(1-e.alpha);a[p][q]-=g*(1-e.alpha);
    a[q][p]-=g;a[q][q]+=g;
    a[c][p]+=g*e.alpha;a[c][q]-=g*e.alpha;
   }
   // Apply the four zero-volt .ic constraints only during DC, before
   // storing the capacitor voltages. Their neighbouring nodes must settle.
   if(!dt)for(int k=0;k<nic;k++){
    const int i=ic[k];
    a[i][i]+=1e5;rhs[i]-=1e5*x[i];
   }
   double err=0;
   for(int k=0;k<n;k++){
    const double value=absd(rhs[k]);
    if(!(value<=err)){
     if(!__builtin_isfinite(value))return false;
     err=value;
    }
   }
   if(err<1e-8&&!limited&&(highZ<0||absd(rhs[highZ])<1e-12)){
    if(reducing){
     recoverLinear();
     reducing=false;
     --iter; // Require a fresh full-system KCL check before state commit.
     continue;
    }
    // Reject the trial BEFORE committing any dynamic state. Refine both
    // the inverter transition and the following envelope charging interval.
    if(track>=0&&dt>floorDt*1.001&&depth<16){
     int emitter=j[track].b;
     if(absd(x[watch]-saved[watch])>.1||absd(x[emitter]-saved[emitter])>.012)break;
    }
    if(dt)++accepted;
    if(mutualK)commitPair(dt);
    else for(int k=0;k<ns;k++){auto &s=speakers[k];s.commit(x[s.a]-x[s.b],dt);}
    peak=maxd(peak,err);
    for(int k=n;k<N;k++){
     if(dt)cross[k]-=rhs[k]*dt;
     else cross[k]=-rhs[k];
    }
    for(int k=0;k<nc;k++){
     auto &e=cap[k];double v=x[e.a]-x[e.b],rc=dt/(e.f*(e.wave?2:1));
     e.i=dt?(v-e.v-(e.wave?rc*e.i:0))/(rc+e.r):0;
     if(dt&&k==bcSlot){double slope;e.i=e.f*(bcCharge(v,slope)-previousQ)/dt;}
     e.v=v-e.r*e.i;
    }
    if(track>=0&&dt){
     auto read=[&](const Junction &e){
      double z=(e.s*(x[e.a]-x[e.b])-e.bv)/e.vt;
      return z < -35?(e.bv?0:-e.s*e.is):junctionCurrent(e,z,e.is*exp(z>e.lim?e.lim:z));
     };
     const auto &f=j[track];
     double ic=f.alpha*read(f)-read(j[track+1])-cap[trackedCap+1].i;
     charge+=ic*dt;square+=ic*ic*dt;elapsed+=dt;
     maxCurrent=maxd(maxCurrent,absd(ic));
    }
    return true;
   }
   for(int k=n;k<N;k++)rhs[k]=0;
   if(reducing)solveReduced();
   else if(specialized&&mutualK){if(alternate)solveAirAlt();else solveAir();}
   else if(specialized){if(alternate)solveAlt();else solve();}
   else{
   for(int i=0;i<n;i++){
    const double invDiag=1/a[i][i];
    for(int k=0;k<len[i];k++){
     int l=u[i][k];if(a[l][i]==0)continue;
     double f=a[l][i]*invDiag;rhs[l]-=f*rhs[i];
     for(int t=0;t<len[i];t++){int h=u[i][t];a[l][h]-=f*a[i][h];}
    }
   }
   for(int i=n-1;i>=0;i--){
    for(int k=0;k<len[i];k++){int l=u[i][k];rhs[i]-=a[i][l]*rhs[l];}
    rhs[i]/=a[i][i];
   }
   }
   double scale=1;
   if(!localNewton||!dt)for(int k=0;k<nj;k++){
    auto &e=j[k];double delta=e.s*(rhs[e.a]-rhs[e.b]);
    if(delta<=.09)continue;
    double bound=maxd(.09,e.bv+.45-e.s*(x[e.a]-x[e.b]));
    if(delta*scale>bound)scale=bound/delta;
   }
   for(int k=0;k<n;k++)x[k]+=scale*rhs[k];
  }
  if(!dt||depth>=16)return false;
  for(int k=0;k<n;k++)x[k]=saved[k];
  return step(dt/2,depth+1)&&step(dt/2,depth+1);
 }
};
static System<192,512> mainboard;
static System<9,24> osc;
static int pins[32],bitHi[19],bitLo[19],battery,keyR,beat,count,modCount;
static bool oldVib,oldTempo,oldKey,resetContact;
static double resetWindow,resetPeak;
static double dt,vt,ct,bat,drive[2],load[38],out[8192],trace[8192];
static int subdiv,rising;
static bool splitEdges;
static double edgeTime[16];
static int frameEdges;
struct DividerEvent {double at; bool vib;};
static DividerEvent queue4520[34];
static int pending4520;
static double cpDelay;
static void risingAt(double t){
 if(splitEdges&&frameEdges<16)edgeTime[frameEdges++]=t<0?0:(t>dt?dt:t);
 count=(count+1)&15;rising++;
}
#include "relaxation.inc"
static void outputs(){
 for(int k=0;k<19;k++){
  bool on=k<4?modCount&(1<<k):k<8?count&(1<<(k-4)):k==18?beat<5:beat==k-8;
  double g=drive[k>=8];
  // Integrate divider transitions occurring within the slower board step.
  double high=relax.valid&&!splitEdges&&k>=4&&k<8?duty[k-4]:double(on);
  mainboard.r[bitHi[k]].g=g*high;mainboard.r[bitLo[k]].g=g*(1-high);
 }
}
extern "C" {
static double motion[8192];
int dividerState(){return count;}
int edgeMode(int enabled,double delay){
 if(!(delay>=0&&delay<dt))return 0;
 splitEdges=enabled!=0;cpDelay=delay;pending4520=0;return 1;
}
int edgeCount(){return frameEdges;}
double edgeOffset(int index){return index>=0&&index<frameEdges?edgeTime[index]:-1;}
double* cones(){return motion;}
int commonAir(double coupling){
 auto &m=mainboard;
 if(m.ns!=2||!(coupling>0))return 0;
 auto &l=m.speakers[0],&r=m.speakers[1];
 if(!(l.k*r.k>coupling*coupling))return 0;
 m.mutualK=coupling;
 m.edge(l.a,r.a);m.edge(l.b,r.a);m.edge(l.a,r.b);m.edge(l.b,r.b);
 return 1;
}
int driver(int a,int b,double re,double le,double bl,double mass,double damp,double k,double area){
 auto &m=mainboard;
 if(m.ns>=2||a<0||b<0||a>=m.n||b>=m.n||!(re>0&&le>0&&bl>0&&mass>0&&damp>0&&k>0&&area>0))return 0;
 m.speakers[m.ns++]={a,b,re,le,bl,mass,damp,k,area};
 m.edge(a,b);return 1;
}
int setup(int n,double fs,double volts,double rt,double t1,double t3,double g1,double g3,int steps,double resetSeconds){
 splitEdges=false;frameEdges=0;pending4520=0;cpDelay=0;
 resetWindow=resetSeconds>0?resetSeconds:90e-9;
 resetPeak=0;
 if(n<=0||n>=192||steps<1)return 0;
 mainboard.setup(n);osc.setup(6);mainboard.highZ=osc.highZ=mainboard.bcSlot=osc.bcSlot=-1;dt=1/fs;subdiv=steps;
 vt=t1;ct=t3;bat=volts;drive[0]=g1;drive[1]=g3;
 oldKey=oldTempo=oldVib=false;count=beat=modCount=rising=0;
 resetContact=false;
 reduced=false;activeKey=0;relax.valid=false;
 relax.divG=relax.shuntG=0;
 keyR=osc.element(0,2,6,0,0,0,0,0,0);
 battery=mainboard.element(0,int(rt),n,0,1,0,0,0,0);
 return 1;
}
int elem(int fast,int kind,int p,int q,int z,double g,double h,double s,double t,double bv){
 if(fast&&kind==0&&(p==3||q==3)){
  const int other=p==3?q:p;
  if(other==8)relax.divG+=g;
  if(other==6)relax.shuntG+=g;
 }
 return fast?osc.element(kind,p,q,z,g,h,s,t,bv):mainboard.element(kind,p,q,z,g,h,s,t,bv);
}
void pin(int k,int node){if(k>=0&&k<32)pins[k]=node;else if(k==32&&node>=0&&node<mainboard.n){
 mainboard.highZ=node;
 for(int i=0;i<mainboard.nc;i++)if(mainboard.cap[i].b==node)mainboard.bcSlot=i;
}}
void tap(int k,double g){if(k>=0&&k<=37)load[k]=g;}
// Existing passive branches only. Supply and CMOS output drivers are private.
int controlG(int k,int a,int b,double g){
 auto &m=mainboard;
 if(k<=battery||k>=bitHi[0]||!__builtin_isfinite(g)||g<0)return 0;
 auto &e=m.r[k];
 if(e.a!=a||e.b!=b)return 0;
 e.g=g;
 m.contactChanged=true;
 if(a==pins[24]||b==pins[24])resetContact=true;
 return 1;
}
void press(int key){
 if(key<0||key>37)return;
 if(reduced&&(activeKey!=key||osc.r[keyR].g!=load[key]))restoreCharge();
 activeKey=key;osc.r[keyR].g=load[key];
 if(reduced&&key&& !relax.valid)identify();
}
void reducePitch(int enabled){
 if(reduced&&!enabled)restoreCharge();
 reduced=enabled;
 if(reduced&&activeKey&&!relax.valid)identify();
}
int pitchReduced(){return relax.valid;}
int start(double rb){
 auto &m=mainboard;
 m.r[battery].g=1/rb;
 for(int k=0;k<19;k++){
  bitHi[k]=m.element(0,pins[k],pins[19],0,0,0,0,0,0);
  bitLo[k]=m.element(0,pins[k],m.n,0,0,0,0,0,0);
  if(bitHi[k]<0||bitLo[k]<0)return -1;
 }
 m.nic=4;m.ic[0]=pins[26];m.ic[1]=pins[27];m.ic[2]=pins[29];m.ic[3]=pins[30];
 outputs();m.prepare();osc.prepare();press(0);

 for(int j=1;j<=12;j++){
  m.ext[m.r[battery].a]=bat*j/(12*rb);
  for(int pass=0;pass<16;pass++){
   if(!m.step(0))return -2;
   osc.x[7]=m.x[pins[20]];osc.x[8]=m.x[pins[21]];
   if(!osc.step(0))return -3;
   double mismatch=maxd(absd(m.ext[pins[20]]+osc.cross[7]),absd(m.ext[pins[21]]+osc.cross[8]));
   m.ext[pins[20]]=-osc.cross[7];m.ext[pins[21]]=-osc.cross[8];
   if(mismatch<1e-8)break;
   if(pass==15&&j==12)return -4;
  }
 }
 for(int k=0;k<m.nc;k++){auto &e=m.cap[k];e.v=m.x[e.a]-m.x[e.b];}
 oldKey=osc.x[5]>vt*m.x[pins[19]];
 // Power-up of the two unloaded inverters starts high, not a clock edge.
 oldTempo=oldVib=true;
 return 1;
}
double* render(int frames){
 if(frames<0||frames>4096)return nullptr;
 auto &m=mainboard;
 for(int f=0;f<frames;f++){
  double v=m.x[pins[19]];
  osc.x[7]=m.x[pins[20]];osc.x[8]=m.x[pins[21]];
  osc.cross[7]=osc.cross[8]=0;
  const int previousCount=count,previousMod=modCount,previousRising=rising;
  frameEdges=0;
  if(relax.valid&&!advanceCharge(v))restoreCharge();
  const int steps=reduced&&!activeKey?1:subdiv;
  if(!relax.valid)for(int k=0;k<steps;k++){
   const double before=osc.x[5];
   if(!osc.step(dt/steps))return nullptr;
   bool clk=osc.x[5]>vt*v;
   if(clk&&!oldKey){
    const double fraction=before>=vt*v?0:(vt*v-before)/(osc.x[5]-before);
    risingAt((k+fraction)*dt/steps);
   }
   oldKey=clk;
  }
  m.ext[pins[20]]=-osc.cross[7]/dt;m.ext[pins[21]]=-osc.cross[8]/dt;
  bool vib=m.x[pins[22]]>vt*v,tempo=m.x[pins[23]]>ct*v;
  const bool vibRise=vib&&!oldVib;
  if(vibRise)modCount=(modCount+1)&15;
  bool advance=tempo&&!oldTempo&&m.x[pins[24]]<=ct*v;
  if(m.x[pins[24]]>ct*v)beat=0;
  else if(advance)beat=(beat+1)%10;
  oldTempo=tempo;oldVib=vib;
  resetPeak=0;
  int n=pending4520;
  if(splitEdges){
   // Carried events precede new events because delay is constant and below dt.
   if(vibRise)queue4520[n++]={cpDelay,true};
   for(int i=0;i<frameEdges;i++)queue4520[n++]={edgeTime[i]+cpDelay,false};
  }
  if(splitEdges&&n){
   // Merge the asynchronous reset sample with every rising CLK1 crossing.
   // Each interval uses the divider bits active at its left endpoint.
   if(rising-previousRising!=frameEdges)return nullptr;
   count=previousCount;modCount=previousMod;
   bool check=(advance||resetContact)&&resetWindow<dt;
   int edge=0;
   double cursor=0;
   for(;;){
    const double next=edge<n&&queue4520[edge].at<dt?queue4520[edge].at:dt;
    const double end=check&&resetWindow<next?resetWindow:next;
    if(end-cursor>1e-12){outputs();if(!m.step(end-cursor))return nullptr;cursor=end;}
    if(check&&resetWindow<=end){
     resetPeak=m.x[pins[24]];
     if(resetPeak>ct*m.x[pins[19]])beat=0;
     check=false;
    }
    while(edge<n&&queue4520[edge].at<=end){
     int &bank=queue4520[edge++].vib?modCount:count;
     bank=(bank+1)&15;
    }
    if(end>=dt)break;
   }
   pending4520=n-edge;
   for(int i=0;i<pending4520;i++){
    queue4520[i]=queue4520[edge+i];queue4520[i].at-=dt;
   }
  }else{
  double remaining=dt;
  if((advance||resetContact)&&resetWindow<dt){
   // Resolve asynchronous feedback through the actual K3 contacts before
   // integrating the rest of the audio frame. Keep the capacitor state.
   outputs();if(!m.step(resetWindow))return nullptr;
   resetPeak=m.x[pins[24]];
   if(resetPeak>ct*m.x[pins[19]])beat=0;
   remaining-=resetWindow;
  }
  outputs();if(!m.step(remaining))return nullptr;
  }
  m.contactChanged=false;
  resetContact=false;
  out[f*2]=m.x[pins[19]]-m.x[pins[31]];
  out[f*2+1]=m.x[pins[19]]-m.x[0];
  for(int k=0;k<m.ns;k++)motion[f*2+k]=m.speakers[k].u;
  trace[f*2]=osc.x[5];trace[f*2+1]=m.x[pins[7]];
 }
 return out;
}
double* probes(){return trace;}
double resetSample(){return resetPeak;}
unsigned acceptedSteps(){return mainboard.accepted;}
#ifdef STUDY_SCHUR
int schurMode(int enabled){
 auto &m=mainboard;
 m.schur=enabled&&m.specialized&&!m.alternate&&m.compatiblePorts();
 return m.schur;
}
#endif
void localNewton(int enabled){mainboard.localNewton=enabled!=0;}
int followPulse(int node,int junction,int slot,double minStep){
 auto &m=mainboard;
 if(node<0||node>=m.n||junction<0||junction>=m.nj-1||slot<0||slot>=m.nc-1||!(minStep>0))return 0;
 const auto &f=m.j[junction];
 if(f.b>=m.n||m.cap[slot].a!=f.a||m.cap[slot].b!=f.b||m.cap[slot+1].b!=f.c)return 0;
 m.track=junction;m.trackedCap=slot;m.watch=node;m.floorDt=minStep;
 m.charge=m.square=m.elapsed=m.maxCurrent=0;
 return 1;
}
double pulseMetric(int k){
 auto &m=mainboard;
 return k==0?m.elapsed:k==1?m.charge:k==2?m.square:m.maxCurrent;
}
unsigned oscillatorSteps(){return osc.accepted;}
// Forward and reverse Ebers-Moll junctions, then the signed displacement
// currents of Cbe and Cbc. Terminal ordering C, B, E. Positive into device.
double transistorProbe(int fast,int j,int k,int pin,int current){
 if(j<0||k<0||pin<0||pin>2||j>=(fast?osc.nj:mainboard.nj)-1||
    k>=(fast?osc.nc:mainboard.nc)-1||(fast&&relax.valid))return __builtin_nan("");
 const auto *pairs=fast?osc.j:mainboard.j;
 const auto *caps=fast?osc.cap:mainboard.cap;
 const double *x=fast?osc.x:mainboard.x;
 const auto &f=pairs[j],&r=pairs[j+1];
 if(f.a!=r.a||f.b!=r.c||f.c!=r.b||caps[k].a!=f.a||caps[k].b!=f.b||
    caps[k+1].a!=r.a||caps[k+1].b!=r.b)return __builtin_nan("");
 if(!current)return x[pin==0?f.c:pin==1?f.a:f.b];
 auto read=[&](const Junction& e){
  double z=(e.s*(x[e.a]-x[e.b])-e.bv)/e.vt;
  return z < -35?(e.bv?0:-e.s*e.is):junctionCurrent(e,z,e.is*exp(z>e.lim?e.lim:z));
 };
 double a=read(f),b=read(r),be=caps[k].i,bc=caps[k+1].i;
 // The optional reverse E-B junction is the third branch of the device.
 if(j+2<(fast?osc.nj:mainboard.nj)){
  const auto &eb=pairs[j+2];
  if(eb.bv>0&&eb.a==f.b&&eb.b==f.a)be-=read(eb);
 }
 if(pin==0)return f.alpha*a-b-bc;
 if(pin==1)return (1-f.alpha)*a+(1-r.alpha)*b+be+bc;
 return r.alpha*b-a-be;
}
// Signed terminal quantities at the last accepted step, including ESR.
double capacitorProbe(int fast,int k,int current){
 if(k<0||k>=(fast?osc.nc:mainboard.nc)||(fast&&relax.valid))return __builtin_nan("");
 const auto &c=fast?osc.cap[k]:mainboard.cap[k];
 return current?c.i:c.v+c.r*c.i;
}
double capCurrent(int k){
 return k>=0&&k<mainboard.nc?mainboard.cap[k].i:__builtin_nan("");
}
int edges(){return rising;}
int iterations(int fast){return fast?osc.iters:mainboard.iters;}
int specialization(){return mainboard.specialized+2*osc.specialized;}
void generic(){mainboard.specialized=osc.specialized=false;}
double residual(){return maxd(mainboard.peak,osc.peak);}
double voltage(int k){return k>=0&&k<mainboard.n?mainboard.x[k]:0;}
}
