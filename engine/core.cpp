// Fixed-capacity mixed-signal kernel. SI units. No allocator on the audio thread.
using U=unsigned;
constexpr int N=20, B=24, SIZE=512;
static double mat[N][N+1],inv[N][N],rhs[N],x[N],base[N];
static int dim,count,sourceCount;
struct Capacitor{int a,b;double g,v;};
static Capacitor caps[B];
static int idx[B];
static double dt;
static float samples[SIZE];
static double absd(double v){return v<0?-v:v;}
static double maxd(double a,double b){return a>b?a:b;}
static double read(int i){return i<0?0:x[i];}
static void inc(int a,int b,double y){if(a>=0&&b>=0)mat[a][b]+=y;}
static void stamp(int a,int b,double g){
 inc(a,a,g);inc(b,b,g);inc(a,b,-g);inc(b,a,-g);
}
struct Timer{
 double tau[2],step[2],swing[2],margin,charge;
 static double fraction(double x){
   // 1 - exp(-x), fourth-order Pade near zero, bounded for short time constants.
   return x>1 ? 1-1/(1+x*(1+x*(.5+x*(1./6+x/24)))) : x/(1+x*(.5+x/12));
 }
 int state;
 void set(double ra,double rb,double ca,double cb,double rca,double rcb,double v,double be,double sat){
   margin=v-be;
   tau[0]=ra*ca;tau[1]=rb*cb;
   // Recovery of the conducting side's opposite collector, Padé integrator.
   step[0]=dt/(rca*ca);step[1]=dt/(rcb*cb);
   swing[0]=swing[1]=v-sat;
 }
 double recovered[2];
 bool tick(double mod){
   const int j=state,k=1-j;
   const double rate=fraction(dt/(tau[j]*mod));
   const double prev=charge;
   charge+=(margin-charge)*rate;
   if(charge<0){
     recovered[k]+=(swing[k]-recovered[k])*fraction(step[k]);
     return false;
   }
   const double unused=charge/maxd(1e-15,charge-prev);
   // Attribute both parts of a crossing step to the correct collector.
   recovered[k]+=(swing[k]-recovered[k])*fraction((1-unused)*step[k]);
   state=k;charge=-recovered[k];recovered[j]=swing[j]*fraction(unused*step[j]);
   charge+=(margin-charge)*fraction(unused*dt/(tau[k]*mod));
   return true;
 }
};
static Timer clocks[4];
struct Divider{int bit;double recovery,step,threshold;};
static Divider divs[8];
struct SeriesPort{
 // Trapezoidal capacitor port b[n] = a[n-1], adapted to a resistive termination.
 double r,reflected;
 double current(double v,double resistance){
   double i=(v-reflected)/(resistance+r);
   reflected+=2*r*i;
   return i;
 }
};
static SeriesPort port;
static double rl,rf,vt,vsat,beta,bn,bp,vcc;
static int driveSource,dividerTap,oversample;
static double highLevel,lowLevel,modDepth,modStep,modState,modMean;
static int inputNode;
static double inResistance;
static bool enabled;
extern "C" {
void reset(int nodes,double sr,int os){
 dim=nodes;count=sourceCount=0;oversample=os;dt=1/(sr*os);
 for(int i=0;i<N;i++){
   base[i]=rhs[i]=x[i]=0;
   for(int j=0;j<N;j++)mat[i][j]=inv[i][j]=0;
 }
 for(auto &t:clocks){t.state=0;t.charge=-2;t.recovered[0]=t.recovered[1]=0;}
 for(auto &d:divs){d.bit=0;d.recovery=1;}
 port.reflected=-.65;modState=0;enabled=false;
}
void resistor(int a,int b,double r){stamp(a,b,1/r);}
void capacitor(int a,int b,double c){
 double g=c/dt;caps[count++]={a,b,g,0};stamp(a,b,g);
}
void voltage(int a,int b,double v){
 int j=dim++;idx[sourceCount++]=j;
 inc(a,j,1);inc(j,a,1);inc(b,j,-1);inc(j,b,-1);base[j]=v;
}
void setSource(int i,double v){base[idx[i]]=v;}
int factor(){
 for(int i=0;i<dim;i++)inv[i][i]=1;
 for(int k=0;k<dim;k++){
   int pivot=k;
   for(int i=k+1;i<dim;i++)if(absd(mat[i][k])>absd(mat[pivot][k]))pivot=i;
   if(absd(mat[pivot][k])<1e-14)return 0;
   for(int j=0;j<dim;j++){
     double v=mat[k][j];mat[k][j]=mat[pivot][j];mat[pivot][j]=v;
     v=inv[k][j];inv[k][j]=inv[pivot][j];inv[pivot][j]=v;
   }
   double scale=1/mat[k][k];
   for(int j=0;j<dim;j++){mat[k][j]*=scale;inv[k][j]*=scale;}
   for(int i=0;i<dim;i++)if(i!=k){
     double g=mat[i][k];
     for(int j=0;j<dim;j++){mat[i][j]-=g*mat[k][j];inv[i][j]-=g*inv[k][j];}
   }
 }
 return 1;
}
double advance(int probe){
 for(int i=0;i<dim;i++)rhs[i]=base[i];
 for(int i=0;i<count;i++){
   auto &c=caps[i];double h=c.g*c.v;
   if(c.a>=0)rhs[c.a]+=h;
   if(c.b>=0)rhs[c.b]-=h;
 }
 for(int i=0;i<dim;i++){
   double s=0;for(int j=0;j<dim;j++)s+=inv[i][j]*rhs[j];
   x[i]=s;
 }
 for(int i=0;i<count;i++){auto &c=caps[i];c.v=read(c.a)-read(c.b);}
 return read(probe);
}
int timerState(int index){
 return index>=0 && index<4 ? clocks[index].state : -1;
}
void timer(int i,double a,double b,double ca,double cb,double rca,double rcb,double v,double be,double sat){
 clocks[i].set(a,b,ca,cb,rca,rcb,v,be,sat);
}
void divider(int i,double rc,double limit){
 divs[i].step=dt/(rc+dt);divs[i].threshold=limit;
}
void route(int source,int tap,double lo,double hi,double depth,double tau,double mean){
 driveSource=source;dividerTap=tap;lowLevel=lo;highLevel=hi;
 modDepth=depth;modStep=dt/(tau+dt);modMean=mean;
}
void output(int node,double be,double sat,double hfe,double n,double p,double supply,double pull,double load,double cap){
 inputNode=node;vt=be;vsat=sat;beta=hfe;bn=n;bp=p;vcc=supply;rf=pull;rl=load;port.r=dt/(2*cap);
 inResistance=inv[node][node];enabled=true;
}
double step(){
 clocks[0].tick(1);
 double target=clocks[0].state-modMean;
 modState+=(target-modState)*modStep;
 bool edge=clocks[1].tick(maxd(.5,1+modState*modDepth))&&clocks[1].state==0;
 for(int i=0;i<=dividerTap;i++){
   auto &d=divs[i];d.recovery+=(1-d.recovery)*d.step;
   if(edge&&d.recovery>d.threshold){d.bit^=1;d.recovery=0;edge=d.bit==0;}
   else edge=false;
 }
 setSource(driveSource,divs[dividerTap].bit?highLevel:lowLevel);
 const double open=advance(inputNode);
 // Piecewise base clamp on a memoryless input network.
 double sink=beta*maxd(0,open-vt)/inResistance;
 double drive=-rf*sink-port.reflected;
 double r=rf/((drive>0?bn:bp)+1);
 double source=drive>.65?-rf*sink-.65:drive<-.32?-rf*sink+.32:port.reflected;
 double i=(source-port.reflected)/(port.r+r);
 double drop=rf*sink+r*i;
 if(vcc+rl*(i-drop/rf)-drop<vsat){
   const double par=rl*rf/(rl+rf);
   double idle=par*(vcc/rl+vsat/rf);
   i=port.current(vsat+.32-idle,par);
   return vcc-idle-par*i;
 }
 i=port.current(source,r);
 return rl*(drop/rf-i);
}
float* render(int frames){
 if(frames<0||frames>SIZE||!enabled)return nullptr;
 for(int i=0;i<frames;i++){
   double sum=0;
   for(int k=0;k<oversample;k++)sum+=step();
   samples[i]=float(sum/oversample);
 }
 return samples;
}
}

