// WDF series capacitor with ESR, adapted to its Thevenin termination.
// Used for the supply-referenced speaker port. The returned current also
// gives the reciprocal load on the power stage for the MNA interface.
struct SeriesCap {
 double b,rc,esr;
 void init(double voltage,double c,double resistance,double fs){
  b=voltage;rc=1/(2*c*fs);esr=resistance;
 }
 double accept(double source,double r){
  const double current=(source-b)/(r+esr+rc);
  b+=2*rc*current;
  return current;
 }
};
struct SpeakerPort {
 SeriesCap cap;
 double rg,rfeed,i,u;
 void setup(double fs,double c,double esr,double load,double feed,double dc){
  rg=load; rfeed=feed;
  cap.init(dc,c,esr,fs);
 }
 double tick(double supply,double high,double output){
  const double r=rg*rfeed/(rg+rfeed);
  const double v=(supply/rg+high/rfeed)*r;
  i=cap.accept(v-output,r);
  u=v-r*i;
  return supply-u;
 }
};
static SpeakerPort port[2];
extern "C" {
 void init(int ch,double fs,double c,double esr,double load,double feed,double dc){
  if(unsigned(ch)<2)port[ch].setup(fs,c,esr,load,feed,dc);
 }
 double tick(int ch,double supply,double high,double output){
  return unsigned(ch)<2?port[ch].tick(supply,high,output):0;
 }
 double current(int ch){return unsigned(ch)<2?port[ch].i:0;}
}
