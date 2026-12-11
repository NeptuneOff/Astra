#pragma once
#include <array>
#include <vector>
#include <cmath>
#include <numbers>
#include <stdexcept>
namespace astra {
inline constexpr double G=0.0002959122082855911;
inline constexpr double AU=149597870700.0, DAY=86400.0;
using Packet=std::array<double,10>;
enum class ThermalModel { legacy_sensible, absolute_phase };
struct Particles {
 std::array<std::vector<double>,10> c;
 ThermalModel energy_model;
 explicit Particles(const std::vector<Packet>& p,ThermalModel model=ThermalModel::legacy_sensible):energy_model(model) {
  if(p.size()>65536) throw std::invalid_argument("capacity");
  for(auto& q:p) {
   for(double v:q) if(!std::isfinite(v)) throw std::invalid_argument("nonfinite");
   if(q[0]<=0||q[5]<0||q[6]<=0||q[7]<=0||q[8]<0||q[9]<0||q[9]>8||std::floor(q[9])!=q[9]) throw std::invalid_argument("packet");
   for(unsigned k=0;k<10;++k)c[k].push_back(q[k]);
  }
 }
 std::size_t size() const {return c[0].size();}
};
inline double W(double r,double h){
 const double q=r/h;
 return q>=2?0:10/(7*std::numbers::pi*h*h)*(q<1?1-1.5*q*q+.75*q*q*q:.25*std::pow(2-q,3));
}
struct Geometry {std::vector<double> rho,ax,ay;double gravity=0;};
inline Geometry direct(const Particles& p){
 const auto& [m,x,y,vx,vy,u,h,rho0,k,material]=p.c;
 auto n=p.size(); Geometry a{std::vector<double>(n),std::vector<double>(n),std::vector<double>(n)};
 for(std::size_t i=0;i<n;++i)a.rho[i]=m[i]*W(0,h[i]);
 for(std::size_t i=0;i<n;++i)for(std::size_t j=i+1;j<n;++j){
  double dx=x[j]-x[i],dy=y[j]-y[i],r2=dx*dx+dy*dy,hs=(h[i]+h[j])/2;
  if(r2<4*hs*hs){double w=W(std::sqrt(r2),hs);a.rho[i]+=m[j]*w;a.rho[j]+=m[i]*w;}
  double soft=.2*(h[i]+h[j]),d2=r2+soft*soft,rr=std::sqrt(d2),f=G/(d2*rr);
  a.gravity-=G*m[i]*m[j]/rr;
  a.ax[i]+=f*m[j]*dx;a.ay[i]+=f*m[j]*dy;
  a.ax[j]-=f*m[i]*dx;a.ay[j]-=f*m[i]*dy;
 }
 return a;
}
inline std::array<double,4> conserved(const Particles& p){
 std::array<double,4> a{};const auto& [m,x,y,vx,vy,u,h,rho0,k,material]=p.c;
 for(std::size_t i=0;i<p.size();++i){a[0]+=m[i];a[1]+=m[i]*vx[i];a[2]+=m[i]*vy[i];a[3]+=m[i]*(x[i]*vy[i]-y[i]*vx[i]);}return a;
}
}
