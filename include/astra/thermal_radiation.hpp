#pragma once
#include "astra/hydro.hpp"
#include <limits>
namespace astra {
// Explicit radiative boundary condition. The caller supplies *exposed* 3D
// surface area in m²; a planar SPH kernel does not determine it uniquely.
inline constexpr double solar_mass_kg=1.98847e30;
inline constexpr double stefan_boltzmann=5.670374419e-8;
struct RadiationSurface {double area_m2=0,emissivity=0;};
struct RadiationEnvironment {
 double background_kelvin=thermal_reference_kelvin;
 std::vector<RadiationSurface> surface;
};
struct RadiationBudget {
 // Same energy units as Energy::thermal, not joules.
 double absorbed=0,emitted=0;
 std::size_t reference_floor=0;
 double net()const{return absorbed-emitted;}
};
// Backward-Euler integration of epsilon*sigma*A*(T_bg^4-T^4).
// Bracketed solve is monotonic, stable for arbitrary positive duration and
// cannot overshoot equilibrium. The legacy sensible-energy reference limits
// the represented temperature to >=298.15 K; floor hits are reported.
inline RadiationBudget thermal_radiation(Particles& p,double dt,
                                          const RadiationEnvironment& env,
                                          ThermalModel model=ThermalModel::legacy_sensible){
 if(p.energy_model!=model)throw std::invalid_argument("radiation energy representation");
 if(!std::isfinite(dt)||dt<0||!std::isfinite(env.background_kelvin)||
    env.background_kelvin<0||env.surface.size()!=p.size())
  throw std::invalid_argument("radiative environment");
 auto next=p.c[5];RadiationBudget budget;
 for(std::size_t i=0;i<p.size();++i){
  const auto [area,eps]=env.surface[i];
  if(!std::isfinite(area)||area<0||!std::isfinite(eps)||eps<0||eps>1)
   throw std::invalid_argument("radiative surface");
  if(dt==0||area==0||eps==0)continue;
  const auto material=static_cast<unsigned>(p.c[9][i]);
  const double t=model_temperature(next[i],material,model),bg=env.background_kelvin;
  if(t==bg)continue;
  if(model==ThermalModel::absolute_phase){
   // Solve directly in caloric-energy space: radiation can add/remove
   // latent energy without changing the temperature on a phase plateau.
   const auto target=phase_energy_interval(bg,material);
   const double u0=next[i],ueq=t>bg?target.high:target.low;
   double lo=std::min(u0,ueq),hi=std::max(u0,ueq);
   if(!std::isfinite(hi))throw std::overflow_error("radiative target");
   const double scale=std::max(t,bg),xb=bg/scale;
   auto fourth=[](double x){const double q=x*x;return q*q;};
   const long double coeff=static_cast<long double>(dt)*DAY*eps*stefan_boltzmann*area/
    (static_cast<long double>(p.c[0][i])*solar_mass_kg*specific_energy_si)*
    scale*scale*scale*scale;
   if(std::isnan(coeff))throw std::overflow_error("radiative coefficient");
   for(int k=0;k<64;++k){
    const double mid=lo+(hi-lo)*.5;
    if(mid==lo||mid==hi)break;
    const double x=model_temperature(mid,material,model)/scale;
    const double d=fourth(x)-fourth(xb);
    const long double res=coeff>1?(mid-u0)/coeff+d:(mid-u0)+coeff*d;
    if(res>0)hi=mid;else lo=mid;
   }
   const double u=lo+(hi-lo)*.5,delta=p.c[0][i]*(u-u0);
   if(delta>=0)budget.absorbed+=delta;else budget.emitted-=delta;
   if(!std::isfinite(budget.absorbed)||!std::isfinite(budget.emitted))
    throw std::overflow_error("radiative energy budget");
   next[i]=u;continue;
  }
  const double scale=std::max(t,bg),x0=t/scale,xb=bg/scale;
  const double floor=thermal_reference_kelvin/scale;
  const double lo0=std::max(floor,std::min(x0,xb)),hi0=std::max(x0,xb);
  const long double lambda=static_cast<long double>(dt)*DAY*eps*stefan_boltzmann*area/
   (static_cast<long double>(p.c[0][i])*solar_mass_kg*heat_capacity_si[material])*
   scale*scale*scale;
  if(std::isnan(lambda))throw std::overflow_error("radiative coefficient");
  auto fourth=[](double x){const double q=x*x;return q*q;};
  auto residual=[&](double x){
   const double delta=fourth(x)-fourth(xb);
   return lambda>1?(x-x0)/lambda+delta:(x-x0)+lambda*delta;
  };
  double lo=lo0,hi=hi0;
  if(residual(lo)>0){hi=lo;++budget.reference_floor;}
  else for(int k=0;k<64;++k){
   const double mid=lo+(hi-lo)*.5;
   if(mid==lo||mid==hi)break;
   if(residual(mid)>0)hi=mid;else lo=mid;
  }
  const double temp=std::clamp(scale*(lo+(hi-lo)*.5),
   std::max(thermal_reference_kelvin,std::min(t,bg)),std::max(t,bg));
  const double u=thermal_specific_energy(temp,material);
  const double delta=p.c[0][i]*(u-next[i]);
  if(delta>=0)budget.absorbed+=delta;else budget.emitted-=delta;
  if(!std::isfinite(budget.absorbed)||!std::isfinite(budget.emitted))
   throw std::overflow_error("radiative energy budget");
  next[i]=u;
 }
 p.c[5].swap(next);return budget;
}
}
