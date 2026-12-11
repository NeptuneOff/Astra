#pragma once
#include "astra/reference.hpp"
#include <algorithm>
namespace astra {
inline constexpr std::array<double,9> thermal_coeff{.6,.4,.2,.55,.35,.28,.38,.40,.42};
// Opt-in conservative thermal diffusion; u remains the saved specific energy.
// Exact pair relaxation avoids negative energy even for large timesteps.
inline void thermal_diffusion(Particles& p,double dt,double diffusivity){
 if(!std::isfinite(dt)||dt<0||!std::isfinite(diffusivity)||diffusivity<0)
  throw std::invalid_argument("thermal diffusion parameters");
 auto& [m,x,y,vx,vy,u,h,rho0,k,material]=p.c;
 for(std::size_t i=0;i<p.size();++i)for(std::size_t j=i+1;j<p.size();++j){
  const double hs=.5*(h[i]+h[j]),q=std::hypot(x[i]-x[j],y[i]-y[j])/hs;
  if(q>=2)continue;
  const double weight=1-.5*q;
  const double fraction=-std::expm1(-diffusivity*dt/(hs*hs)*weight*weight);
  const double delta=(u[j]-u[i])*fraction;
  const double scale=std::max(m[i],m[j]),a=m[i]/scale,b=m[j]/scale;
  u[i]+=delta*b/(a+b);
  u[j]-=delta*a/(a+b);
 }
}
inline double grad_over_r(double r,double h){
 const double q=r/h;
 return r==0||q>=2?0:10/(7*std::numbers::pi*h*h*h)*(q<1?-3*q+2.25*q*q:-.75*(2-q)*(2-q))/r;
}
struct Hydro {Geometry geometry;std::vector<double> du,limiter;};
inline Hydro hydro(const Particles& p){
 const auto& [m,x,y,vx,vy,u,h,rho0,k,material]=p.c;
 const auto n=p.size();
 Hydro out{direct(p),std::vector<double>(n),std::vector<double>(n)};
 auto& a=out.geometry;auto& rho=a.rho;
 std::vector<double> div(n),curl(n),pressure(n),thermal(n),sound2(n);
 auto pairs=[&](auto fn){
  for(std::size_t i=0;i<n;++i)for(std::size_t j=i+1;j<n;++j){
   double dx=x[i]-x[j],dy=y[i]-y[j],r2=dx*dx+dy*dy,hs=(h[i]+h[j])*.5;
   if(r2>0&&r2<4*hs*hs)fn(i,j,dx,dy,r2,hs,grad_over_r(std::sqrt(r2),hs));
  }
 };
 pairs([&](auto i,auto j,double dx,double dy,double,double,double g){
  double dvx=vx[j]-vx[i],dvy=vy[j]-vy[i],d=(dvx*dx+dvy*dy)*g,z=(dvy*dx-dvx*dy)*g;
  div[i]+=m[j]*d;div[j]+=m[i]*d;curl[i]+=m[j]*z;curl[j]+=m[i]*z;
 });
 for(std::size_t i=0;i<n;++i){
  double t=thermal_coeff[static_cast<unsigned>(material[i])],inv=1/rho[i];
  sound2[i]=t*(1+t)*u[i];thermal[i]=t*u[i]*inv;
  pressure[i]=k[i]*std::max(0.,rho[i]-rho0[i])*inv*inv+thermal[i];
  double d=std::abs(div[i]),z=std::abs(curl[i]);
  const double denominator=d+z+1e-4*rho[i]*std::sqrt(k[i]+sound2[i])/h[i];
  out.limiter[i]=denominator>0?d/denominator:0.;
 }
 pairs([&](auto i,auto j,double dx,double dy,double r2,double hs,double g){
  double dot=(vx[i]-vx[j])*dx+(vy[i]-vy[j])*dy,mu=dot*hs/(r2+.01*hs*hs);
  double vis=dot<0?(-std::sqrt(std::max(k[i],k[j])+std::max(sound2[i],sound2[j]))*mu+2*mu*mu)/((rho[i]+rho[j])*.5)*.5*(out.limiter[i]+out.limiter[j]):0;
  double f=-(pressure[i]+pressure[j]+vis)*g,t=-(thermal[i]+thermal[j]+vis)*g,work=-.5*t*dot;
  out.du[i]+=m[j]*work;out.du[j]+=m[i]*work;
  a.ax[i]+=m[j]*f*dx;a.ay[i]+=m[j]*f*dy;
  a.ax[j]-=m[i]*f*dx;a.ay[j]-=m[i]*f*dy;
 });
 return out;
}
}
