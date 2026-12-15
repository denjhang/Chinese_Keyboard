// Reduced-order oscillator. Resistance in kohm, period in us.
static float cycles[2][256],out[192000];
extern "C" {
float *table(){return &cycles[0][0];}
float *samples(){return out;}
// Alternating RC charge from the negative collector step to Vbe.
void lfo(int n,double sampleRate,double r,double c){
    double v=-7.3;
    int sign=1;
    for(int i=0;i<n;i++){
        v+=(8-v)/(sampleRate*r*c);
        if(v>=.7){sign=-sign;v-=8;}
        out[i]=sign;
    }
}
double pitch(double r,double c0,double c1,double c2,double c3,int divisor){
    return 1e6/((c0+r*(c1+r*(c2+r*c3)))*divisor);
}
void synth(int n,double increment,double blend,double gain){
    double phase=0;
    for(int i=0;i<n;i++){
        double sum=0;
        for(int j=0;j<4;j++){
            int k=int(phase),h=(k+1)&255;
            double x=phase-k;
            double a=cycles[0][k]*(1-x)+cycles[0][h]*x;
            double b=cycles[1][k]*(1-x)+cycles[1][h]*x;
            sum+=a+(b-a)*blend;
            phase+=increment*64;
            if(phase>=256)phase-=256;
        }
        out[i]=sum*gain*.25;
    }
}
}
