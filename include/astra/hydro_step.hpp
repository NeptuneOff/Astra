#pragma once
#include "astra/thermal_radiation.hpp"
#include <utility>
namespace astra {
inline double hydro_limit(const Particles& p,const Hydro& f,double max_dt,ThermalWork mode=ThermalWork::local){
 if(!std::isfinite(max_dt)||max_dt<0)throw std::invalid_argument("invalid timestep");
 for(std::size_t i=0;i<p.size();++i){
  const double h=p.c[6][i];
  const double sound=std::sqrt(p.c[8][i]+thermal_sound_squared(p.c[5][i],static_cast<unsigned>(p.c[9][i]),mode));
  max_dt=std::min({max_dt,.12*h/std::max(sound,1e-30),.12*std::sqrt(h/std::max(1e-30,std::hypot(f.geometry.ax[i],f.geometry.ay[i])))});
 }
 return max_dt;
}
inline double hydro_step(Particles& p,double max_dt,double diffusivity=0,
                         ThermalWork mode=ThermalWork::local,
                         const RadiationEnvironment* radiation=nullptr,
                         RadiationBudget* radiation_budget=nullptr){
 if(p.energy_model!=thermal_model(mode))throw std::invalid_argument("step energy representation");
 if(!std::isfinite(diffusivity)||diffusivity<0)throw std::invalid_argument("invalid diffusivity");
 if(!std::isfinite(max_dt)||max_dt<0)throw std::invalid_argument("invalid timestep");
 if(!p.size()){
  if(radiation)thermal_radiation(p,0,*radiation,thermal_model(mode));
  if(radiation_budget)*radiation_budget={};
  return max_dt;
 }
 auto f=hydro(p,mode);
 double dt=hydro_limit(p,f,max_dt,mode);
 if(mode!=ThermalWork::shared_legacy){
  for(std::size_t i=0;i<p.size();++i)
   if(f.du[i]<0)dt=std::min(dt,.5*p.c[5][i]/(-f.du[i]));
 }
 // Reject and subdivide negative-energy trials instead of clipping and
 // silently injecting energy. The original state remains unchanged on failure.
 while(dt>1e-12){
  auto next=p;
  auto kick=[&](const Hydro& a){
   for(std::size_t i=0;i<p.size();++i){
    next.c[3][i]+=.5*dt*a.geometry.ax[i];
    next.c[4][i]+=.5*dt*a.geometry.ay[i];
    const double u=next.c[5][i]+.5*dt*a.du[i];
    if(!std::isfinite(u))throw std::overflow_error("thermal state");
    if(u<0&&mode!=ThermalWork::shared_legacy)return false;
    next.c[5][i]=std::max(0.,u); // compatibility only in legacy mode
   }
   return true;
  };
  if(!kick(f)){dt*=.5;continue;}
  for(std::size_t i=0;i<p.size();++i){
   next.c[1][i]+=dt*next.c[3][i];next.c[2][i]+=dt*next.c[4][i];
  }
  if(!kick(hydro(next,mode))){dt*=.5;continue;}
  if(diffusivity>0)thermal_diffusion(next,dt,diffusivity,thermal_model(mode));
  RadiationBudget exchange;
  if(radiation)exchange=thermal_radiation(next,dt,*radiation,thermal_model(mode));
  for(unsigned k=1;k<=5;++k)for(double v:next.c[k])
   if(!std::isfinite(v))throw std::overflow_error("SPH state");
  p=std::move(next);
  if(radiation_budget)*radiation_budget=exchange;
  return dt;
 }
 return 0;
}
struct Energy {double gravity=0,kinetic=0,thermal=0,compression=0,sensible=0,latent=0;
 double total()const{return gravity+kinetic+thermal+compression;}};
inline Energy energy_components(const Particles& p){
 auto g=direct(p);Energy e;e.gravity=g.gravity;
 for(std::size_t i=0;i<p.size();++i){
  const double m=p.c[0][i],q=std::max(1.,g.rho[i]/p.c[7][i]);
  e.kinetic+=.5*m*(p.c[3][i]*p.c[3][i]+p.c[4][i]*p.c[4][i]);
  const double u=p.c[5][i];
  e.thermal+=m*u;
  const double sensible=p.energy_model==ThermalModel::absolute_phase?
   phase_state(u,static_cast<unsigned>(p.c[9][i])).sensible:u;
  e.sensible+=m*sensible;e.latent+=m*std::max(0.,u-sensible);
  e.compression+=m*p.c[8][i]*(std::log(q)+1/q-1);
 }
 return e;
}
}
