#pragma once
#include "astra/reference.hpp"
#include <algorithm>
namespace astra {
inline constexpr std::array<double,9> heat_capacity_si{450,1000,4184,440,710,710,730,575,520};
inline constexpr double thermal_reference_kelvin=298.15;
inline constexpr double specific_energy_si=(AU/DAY)*(AU/DAY);
enum class Phase { solid, melting, liquid, boiling, gas, unmodelled };
struct PhaseMaterial {
 double cs,cl,cg,tm,tb,lf,lv;
 bool transitions;
};
// Constant effective heat capacities, normal-pressure transition thresholds.
// Water: OpenStax Physics 11.3; iron/nickel transition data: Kettering
// University EP342 metals reference. Latent enthalpies used as an effective
// caloric reservoir (not a calibrated internal-energy EOS).
// Other material IDs retain a single sensible-energy branch rather than
// inventing melting/boiling data for mixtures or decomposing compounds.
inline constexpr std::array<PhaseMaterial,9> phase_materials{{
 {450,820,450,1811,3134,247000,6090000,true},
 {1000,1000,1000,0,0,0,0,false},
 {2090,4184,1860,273.15,373.15,334000,2256000,true},
 {440,660,450,1728,3003,298000,6460000,true},
 {710,710,710,0,0,0,0,false},
 {710,710,710,0,0,0,0,false},
 {730,730,730,0,0,0,0,false},
 {575,575,575,0,0,0,0,false},
 {520,520,520,0,0,0,0,false}
}};
struct ThermalState {
 double kelvin,sensible,solid,liquid,gas;
 Phase phase;
};
struct EnergyInterval { double low,high; };
inline const PhaseMaterial& phase_material(unsigned id){
 if(id>=phase_materials.size())throw std::invalid_argument("material");
 return phase_materials[id];
}
inline ThermalState phase_state(double u,unsigned id){
 const auto& p=phase_material(id);
 if(!std::isfinite(u)||u<0)throw std::invalid_argument("phase energy");
 // Work in simulation units to avoid overflowing an SI conversion.
 const double cs=p.cs/specific_energy_si,cl=p.cl/specific_energy_si,cg=p.cg/specific_energy_si;
 if(!p.transitions)return {u/cs,u,0,0,0,Phase::unmodelled};
 const double a=cs*p.tm,b=a+p.lf/specific_energy_si,
              c=b+cl*(p.tb-p.tm),d=c+p.lv/specific_energy_si;
 if(u<a)return {u/cs,u,1,0,0,Phase::solid};
 if(u<b){const double f=(u-a)/(b-a);return {p.tm,a,1-f,f,0,Phase::melting};}
 if(u<c)return {p.tm+(u-b)/cl,u-(b-a),0,1,0,Phase::liquid};
 if(u<d){const double f=(u-c)/(d-c);return {p.tb,c-(b-a),0,1-f,f,Phase::boiling};}
 return {p.tb+(u-d)/cg,u-(b-a)-(d-c),0,0,1,Phase::gas};
}
inline EnergyInterval phase_energy_interval(double t,unsigned id){
 const auto& p=phase_material(id);
 if(!std::isfinite(t)||t<0)throw std::invalid_argument("absolute temperature");
 const double cs=p.cs/specific_energy_si,cl=p.cl/specific_energy_si,cg=p.cg/specific_energy_si;
 const double a=cs*p.tm,b=a+p.lf/specific_energy_si,
              c=b+cl*(p.tb-p.tm),d=c+p.lv/specific_energy_si;
 if(!p.transitions||t<p.tm)return {cs*t,cs*t};
 if(t==p.tm)return {a,b};
 if(t<p.tb){const double u=b+cl*(t-p.tm);return {u,u};}
 if(t==p.tb)return {c,d};
 const double u=d+cg*(t-p.tb);return {u,u};
}
inline double model_temperature(double u,unsigned id,ThermalModel model){
 if(id>=heat_capacity_si.size()||!std::isfinite(u)||u<0)throw std::invalid_argument("thermal state");
 const double t=model==ThermalModel::absolute_phase?phase_state(u,id).kelvin:
  thermal_reference_kelvin+u*(specific_energy_si/heat_capacity_si[id]);
 if(!std::isfinite(t))throw std::overflow_error("temperature");
 return t;
}
// Explicit one-way migration: preserve temperature, not the old arbitrary
// energy zero. On a phase plateau select the low-energy endpoint.
inline double migrate_legacy_energy(double u,unsigned id){
 return phase_energy_interval(model_temperature(u,id,ThermalModel::legacy_sensible),id).low;
}
inline void migrate_legacy_thermal(Particles& p){
 if(p.energy_model!=ThermalModel::legacy_sensible)throw std::invalid_argument("thermal state already absolute");
 auto next=p.c[5];
 for(std::size_t i=0;i<p.size();++i)next[i]=migrate_legacy_energy(next[i],static_cast<unsigned>(p.c[9][i]));
 p.c[5].swap(next);
 p.energy_model=ThermalModel::absolute_phase;
}
// Pair equilibration in energy space. Bisection finds the first equal
// temperature without arbitrarily repartitioning latent energy on plateaus.
inline void phase_pair_relax(double& ui,double& uj,double mi,double mj,
                             unsigned i,unsigned j,double fraction){
 if(fraction<=0)return;
 const double ti=model_temperature(ui,i,ThermalModel::absolute_phase),
              tj=model_temperature(uj,j,ThermalModel::absolute_phase);
 if(ti==tj)return;
 if(ti<tj){phase_pair_relax(uj,ui,mj,mi,j,i,fraction);return;}
 // Parameterize the exchange using the smaller mass to keep the bracket
 // well scaled for extreme mass ratios.
 const bool hot_smaller=mi<=mj;
 const double ratio=hot_smaller?mi/mj:mj/mi;
 const double cap=std::max(0.,phase_energy_interval(ti,j).high-uj);
 if(!std::isfinite(cap))throw std::overflow_error("phase conduction target");
 double lo=0,hi=hot_smaller?(ratio>0?std::min(ui,cap/ratio):ui):
                          (ratio>0?std::min(cap,ui/ratio):cap);
 auto hot=[&](double q){return std::max(0.,ui-(hot_smaller?q:q*ratio));};
 auto cold=[&](double q){return uj+(hot_smaller?q*ratio:q);};
 for(int k=0;k<64;++k){
  const double mid=lo+(hi-lo)*.5;
  if(mid==lo||mid==hi)break;
  if(phase_state(hot(mid),i).kelvin<=phase_state(cold(mid),j).kelvin)hi=mid;
  else lo=mid;
 }
 const double q=lo*fraction,unew=hot(q),vnew=cold(q);
 if(!std::isfinite(unew)||!std::isfinite(vnew))throw std::overflow_error("phase conduction");
 ui=unew;uj=vnew;
}
}
