#include "astra/reference.hpp"
#include <iostream>
#include <algorithm>
int main(){
 using namespace astra;
 Particles p({{2e-6,-.00004,0,0,.001,1e-8,.00005,.1,.001,0},{1e-6,.00004,0,0,-.002,2e-8,.00006,.1,.002,1},{3e-7,0,.0001,.001,0,0,.00003,.1,.001,5}});
 auto a=direct(p);auto c=conserved(p);
 auto close=[](double x,double y){return std::isfinite(x)&&std::abs(x-y)<=1e-12*std::max(std::abs(y),1e-20);};
 double ax[]={.044197514157479655,-.08562087270231857,-.009247185375469154},ay[]={.0068766489085723,.006817908785542734,-.06857068867562445},rho[]={369.8814992764983,138.51099131694747,151.57613627799554};
 double fx=0,fy=0,t=0;
 for(unsigned i=0;i<3;++i){if(!close(a.ax[i],ax[i])||!close(a.ay[i],ay[i])||!close(a.rho[i],rho[i]))return 1;fx+=p.c[0][i]*a.ax[i];fy+=p.c[0][i]*a.ay[i];t+=p.c[0][i]*(p.c[1][i]*a.ay[i]-p.c[2][i]*a.ax[i]);}
 if(!close(a.gravity,-9.576562108424914e-12)||!close(c[0],3.3e-6)||!close(c[1],3e-10)||!close(c[2],0)||!close(c[3],-1.9e-13))return 2;
 if(std::abs(fx)>1e-21||std::abs(fy)>1e-21||std::abs(t)>1e-25)return 3;
 try{Particles bad({{0,0,0,0,0,0,1,1,1,0}});return 4;}catch(const std::invalid_argument&){}
 std::cout<<"Reference geometry fixture passed\n";
}
