#pragma once
#include "astra/thermal_phase.hpp"
#include <algorithm>
namespace astra {
inline constexpr std::array<double,9> thermal_coeff{.6,.4,.2,.55,.35,.28,.38,.40,.42};
// Shared with the web chemistry model. u is sensible specific energy above
// 298.15 K in AU^2/day^2, not temperature; constant heat capacities are an
// effective condensed-phase approximation, not a phase-dependent EOS.
inline double thermal_temperature(double u,unsigned material){
 if(material>=heat_capacity_si.size()||!std::isfinite(u)||u<0)
  throw std::invalid_argument("thermal state");
 const double t=thermal_reference_kelvin+u*(specific_energy_si/heat_capacity_si[material]);
 if(!std::isfinite(t))throw std::overflow_error("temperature");
 return t;
}
inline double thermal_specific_energy(double kelvin,unsigned material){
 if(material>=heat_capacity_si.size()||!std::isfinite(kelvin)||kelvin<thermal_reference_kelvin)
  throw std::invalid_argument("temperature below model reference or invalid material");
 return (kelvin-thermal_reference_kelvin)*(heat_capacity_si[material]/specific_energy_si);
}
// Exact pair relaxation to a common temperature, conserving m_i*u_i+m_j*u_j.
// diffusivity is an effective AU^2/day coefficient (not calibrated conductivity).
// Symmetric sweeps reduce pair-order bias without imposing an explicit CFL cap.
inline void thermal_diffusion(Particles& p,double dt,double diffusivity,ThermalModel model=ThermalModel::legacy_sensible){
 if(p.energy_model!=model)throw std::invalid_argument("thermal diffusion energy representation");
 if(!std::isfinite(dt)||dt<0||!std::isfinite(diffusivity)||diffusivity<0)
  throw std::invalid_argument("thermal diffusion parameters");
 if(dt==0||diffusivity==0||p.size()<2)return;
 auto& [m,x,y,vx,vy,u,h,rho0,k,material]=p.c;
 auto next=u;
 auto relax=[&](std::size_t i,std::size_t j){
  const double hs=.5*h[i]+.5*h[j],q=std::hypot(x[i]-x[j],y[i]-y[j])/hs;
  if(q>=2)return;
  const double weight=1-.5*q;
  const double fraction=-std::expm1(-.5*diffusivity*dt/(hs*hs)*weight*weight);
  if(model==ThermalModel::absolute_phase){
   phase_pair_relax(next[i],next[j],m[i],m[j],static_cast<unsigned>(material[i]),static_cast<unsigned>(material[j]),fraction);
   return;
  }
  const double ci=heat_capacity_si[static_cast<unsigned>(material[i])];
  const double cj=heat_capacity_si[static_cast<unsigned>(material[j])];
  const double scale=std::max(m[i],m[j]),a=m[i]/scale,b=m[j]/scale;
  const double denom=a*ci+b*cj;
  // Evaluate the weighted equilibrium in normalized units to avoid mass overflow.
  const double equilibrium=(a*next[i]+b*next[j])/denom;
  const double ui=std::lerp(next[i],ci*equilibrium,fraction);
  const double uj=std::lerp(next[j],cj*equilibrium,fraction);
  if(!std::isfinite(ui)||!std::isfinite(uj)||ui<0||uj<0)
   throw std::overflow_error("thermal diffusion state");
  next[i]=ui;next[j]=uj;
 };
 for(std::size_t i=0;i<p.size();++i)for(std::size_t j=i+1;j<p.size();++j)relax(i,j);
 for(std::size_t i=p.size();i-->0;)for(std::size_t j=p.size();j-->i+1;)relax(i,j);
 u.swap(next);
}
inline double grad_over_r(double r,double h){
 const double q=r/h;
 return r==0||q>=2?0:10/(7*std::numbers::pi*h*h*h)*(q<1?-3*q+2.25*q*q:-.75*(2-q)*(2-q))/r;
}
struct Hydro {Geometry geometry;std::vector<double> du,limiter;};
enum class ThermalWork { local, shared_legacy, phase_aware };
inline ThermalModel thermal_model(ThermalWork mode){
 return mode==ThermalWork::phase_aware?ThermalModel::absolute_phase:ThermalModel::legacy_sensible;
}
inline double pressure_energy(double u,unsigned material,ThermalWork mode){
 // Latent reservoirs do not directly generate sensible thermal pressure.
 return mode==ThermalWork::phase_aware?phase_state(u,material).sensible:u;
}
// Effective specific pressure P/rho. Condensed phases retain the native
// Mie-Gruneisen-like closure; vapour uses the ideal-gas R*T branch. This is
// a pressure proxy for the planar reference, not a calibrated multiphase EOS.
inline double thermal_pressure_specific(double u,unsigned material,ThermalWork mode){
 const double condensed=thermal_coeff[material]*pressure_energy(u,material,mode);
 if(mode!=ThermalWork::phase_aware)return condensed;
 const auto state=phase_state(u,material);
 if(state.gas==0)return condensed;
 constexpr std::array<double,9> molar_mass{.055845,0,.01801528,.0586934,0,0,0,0,0};
 const double gas=8.314462618/molar_mass[material]*state.kelvin/specific_energy_si;
 return std::lerp(condensed,gas,state.gas);
}
inline double thermal_sound_squared(double u,unsigned material,ThermalWork mode){
 const double t=thermal_coeff[material];
 const double baseline=t*(1+t)*u;
 if(mode!=ThermalWork::phase_aware)return baseline;
 // A deliberately conservative CFL bound for the ideal-gas branch.
 return std::max(baseline,2*thermal_pressure_specific(u,material,mode));
}
inline Hydro hydro(const Particles& p,ThermalWork mode=ThermalWork::local){
 if(p.energy_model!=thermal_model(mode))throw std::invalid_argument("hydro energy representation");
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
  const auto id=static_cast<unsigned>(material[i]);
  const double inv=1/rho[i];
  sound2[i]=thermal_sound_squared(u[i],id,mode);
  thermal[i]=thermal_pressure_specific(u[i],id,mode)*inv;
  pressure[i]=k[i]*std::max(0.,rho[i]-rho0[i])*inv*inv+thermal[i];
  double d=std::abs(div[i]),z=std::abs(curl[i]);
  const double denominator=d+z+1e-4*rho[i]*std::sqrt(k[i]+sound2[i])/h[i];
  out.limiter[i]=denominator>0?d/denominator:0.;
 }
 pairs([&](auto i,auto j,double dx,double dy,double r2,double hs,double g){
  double dot=(vx[i]-vx[j])*dx+(vy[i]-vy[j])*dy,mu=dot*hs/(r2+.01*hs*hs);
  double vis=dot<0?(-std::sqrt(std::max(k[i],k[j])+std::max(sound2[i],sound2[j]))*mu+2*mu*mu)/((rho[i]+rho[j])*.5)*.5*(out.limiter[i]+out.limiter[j]):0;
  double f=-(pressure[i]+pressure[j]+vis)*g,t=-(thermal[i]+thermal[j]+vis)*g,work=-.5*t*dot;
  if(mode==ThermalWork::shared_legacy){
   out.du[i]+=m[j]*work;out.du[j]+=m[i]*work;
  }else{
   // Each particle supplies its own thermal pressure work. Viscous heating
   // remains symmetric. Pairwise m*du cancels the thermal+viscous force work.
   // In expansion a cold particle cannot lose a hot neighbour's energy.
   const double rate=g*dot;
   out.du[i]+=m[j]*(thermal[i]+.5*vis)*rate;
   out.du[j]+=m[i]*(thermal[j]+.5*vis)*rate;
  }
  a.ax[i]+=m[j]*f*dx;a.ay[i]+=m[j]*f*dy;
  a.ax[j]-=m[i]*f*dx;a.ay[j]-=m[i]*f*dy;
 });
 return out;
}
}
