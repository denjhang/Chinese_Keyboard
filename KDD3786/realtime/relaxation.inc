// Optional local reduction of the regenerative Q12/Q13 loop. Parameters are
// identified from this board's nonlinear MNA solution on each key change.
// No recorded sound, target frequency or note-to-clock mapping is used.
struct Orbit {
 double upper,lower,highRail,lowKey,tauOn,tauOff,iv,id;
 double clkHigh,clkLow;
};
static bool reduced;
static int activeKey;
static double duty[4];
static struct {
 Orbit fit[3];
 double u,bias,rail;
 double divG,shuntG,gain,start,spacing;
 bool valid;
} relax;
static void restoreCharge(){
 if(!relax.valid)return;
 // Transfer the dielectric state, not a prescribed clock, back to the solver.
 for(int j=0;j<osc.nc;j++){
  auto &e=osc.cap[j];
  e.v=osc.x[e.a]-osc.x[e.b];e.i=0;
  if(e.a==2&&e.b==3)e.v=-relax.u;
 }
 relax.valid=false;
}
static bool characterize(Orbit& curve,double feedback){
 // Finite supply from the mainboard. Only the interface is held stationary
 // for these local trials. Measure two settled conduction intervals.
 auto s=osc;
 s.x[7]=relax.bias;s.x[8]=feedback;
 const double equilibrium=feedback*relax.gain;
 const double threshold=vt*relax.rail;
 bool high=s.x[5]>threshold;
 int rises=0,first=0,fall=0;
 const double h=1./1536000;
 double top=0,bottom=0,hi=0,lo=0,highSum=0,lowSum=0;
 for(int k=1;k<=16000;k++){
  if(!s.step(h))return false;
  const bool on=s.x[5]>threshold;
  const double u=s.x[3]-s.x[2];
  if(on&&!high){
   rises++;
   if(rises==3){
    first=k;
    s.cross[7]=s.cross[8]=0;
    top=bottom=u;hi=s.x[3];lo=s.x[2];
   }else if(rises==4){
    if(fall<=first||fall>=k||top<=bottom||hi<=top||equilibrium-lo>=bottom)return false;
    curve.upper=top;curve.lower=bottom;curve.highRail=hi;curve.lowKey=lo;
    curve.clkHigh=highSum/(fall-first);
    curve.clkLow=lowSum/(k-fall);
    curve.tauOff=(fall-first)*h/log((hi-bottom)/(hi-top));
    curve.tauOn=(k-fall)*h/log((top+lo-equilibrium)/(bottom+lo-equilibrium));
    curve.iv=s.cross[7]/((k-first)*h);
    curve.id=s.cross[8]/((k-first)*h);
    return curve.tauOff>0&&curve.tauOn>0;
   }
  }
  if(rises==3){
   if(on)highSum+=s.x[5];else lowSum+=s.x[5];
   if(high&&!on)fall=k;
   // On the shunted board KEY undershoots before the minimum of U_C13.
   // Evaluate the endpoint using simultaneous samples of KEY and U_C13.
   if(relax.shuntG>0&&u<bottom)lo=s.x[2];
   top=maxd(top,u);bottom=-maxd(-bottom,-u);
   hi=maxd(hi,s.x[3]);
   if(!on&&relax.shuntG==0)lo=-maxd(-lo,-s.x[2]);
  }
  high=on;
 }
 return false;
}
static void identify(){
 relax.bias=mainboard.x[pins[20]];
 relax.rail=mainboard.x[pins[19]];
 if(relax.bias<1||relax.rail<3)return;
 if(relax.divG<=0)return;
 // The 2A star-mesh leaves a shunt at OSC. The mainboard pin still
 // sees the full DIV voltage and receives the measured branch current.
 relax.gain=relax.divG/(relax.divG+relax.shuntG);
 relax.start=relax.shuntG>0?0.:.12;
 relax.spacing=relax.shuntG>0?.5*relax.bias:.30;
 for(int i=0;i<3;i++)if(!characterize(relax.fit[i],relax.start+relax.spacing*i))return;
 relax.u=osc.x[3]-osc.x[2];
 relax.valid=true;
}
static bool advanceCharge(double rail){
 const double bias=osc.x[7],feedback=osc.x[8];
 const double pos=(feedback-relax.start)/relax.spacing;
 if(absd(bias-relax.bias)>.08||absd(rail-relax.rail)>.55||pos<0||pos>2)return false;
 const int i=pos<1?0:1;
 const double t=pos-i;
 const Orbit &a=relax.fit[i],&b=relax.fit[i+1];
 auto interp=[&](double Orbit::*member){return a.*member+t*(b.*member-a.*member);};
 const double limitHigh=interp(&Orbit::upper),limitLow=interp(&Orbit::lower);
 const double highRail=interp(&Orbit::highRail),lowKey=interp(&Orbit::lowKey);
 double remain=dt;
 for(double &d:duty)d=0;
 auto hold=[](double duration){
  for(int bit=0;bit<4;bit++)if(count&(1<<bit))duty[bit]+=duration/dt;
 };
 // Exact propagation of dU/dt=(U_inf-U)/tau up to each switching surface.
 for(int event=0;event<8&&remain>0;event++){
  const double aim=oldKey?highRail:feedback*relax.gain-lowKey;
  const double limit=oldKey?limitHigh:limitLow;
  const double tau=oldKey?interp(&Orbit::tauOff):interp(&Orbit::tauOn);
  const double next=aim+(relax.u-aim)*exp(-remain/tau);
  if(oldKey?next<limit:next>limit){hold(remain);relax.u=next;remain=0;break;}
  const double ratio=(aim-relax.u)/(aim-limit);
  if(ratio>1){double duration=tau*log(ratio);hold(duration);remain-=duration;}
  relax.u=limit;oldKey=!oldKey;
  if(oldKey)risingAt(dt-remain);
 }
 osc.x[3]=oldKey?highRail:lowKey+relax.u;
 osc.x[2]=osc.x[3]-relax.u;
 // CLK1 is on the far side of R16 and has its own input capacitance.
 // Project its phase mean from the identified MNA orbit, never copy OSC.
 osc.x[5]=oldKey?interp(&Orbit::clkHigh):interp(&Orbit::clkLow);
 osc.cross[7]=dt*interp(&Orbit::iv);
 osc.cross[8]=dt*interp(&Orbit::id);
 return true;
}
