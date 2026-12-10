#include "astra/integrator.hpp"
#include <iostream>
using namespace astra;
int main(){
 const double m=1e-6,r=.001,h=.00001,s=.4*h;
 const double omega=std::sqrt(2*G*m/std::pow(4*r*r+s*s,1.5));
 const double period=2*std::numbers::pi/omega;
 Particles initial({{m,-r,0,0,-r*omega,0,h,1,1,0},{m,r,0,0,r*omega,0,h,1,1,0}});
 auto run=[&](int n){
  auto p=initial;auto c=conserved(p);double e=mechanical_energy(p);
  for(int i=0;i<n;++i)gravity_kdk(p,period/n);
  auto d=conserved(p);
  if(d[0]!=c[0]||std::abs(d[1])>1e-18||std::abs(d[2])>1e-18||std::abs(d[3]-c[3])>1e-12*std::abs(c[3])||std::abs((mechanical_energy(p)-e)/e)>1e-4)throw std::runtime_error("conservation");
  return std::hypot(p.c[1][0]+r,p.c[2][0]);
 };
 double a=run(128),b=run(256),c=run(512);
 std::cout<<a<<" "<<b<<" "<<c<<"\n";
 if(!(a/b>3.5&&a/b<4.5&&b/c>3.5&&b/c<4.5))return 1;
 auto p=initial;
 try{gravity_kdk(p,0);return 2;}catch(const std::invalid_argument&){}
 if(p.c!=initial.c)return 3;
}
