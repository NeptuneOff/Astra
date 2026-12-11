#pragma once
#include "astra/hydro_step.hpp"
#include <tuple>
namespace astra {
struct ReactionRule {unsigned metal,product;double ratio,heat_si;};
inline constexpr std::array<ReactionRule,2> reaction_rules{{
 {0,7,32.06/55.845,101671/.087905},
 {3,8,32.06/58.6934,87864/.0907534}
}};
inline constexpr std::array<double,9> material_stiffness{1.5,1,.65,1.65,.55,.30,.70,.82,.95};
struct ReactionReport {
 std::size_t events=0;
 std::array<double,2> products{};
 double heat=0,reference_shift=0,numerical_correction=0;
 bool rejected=false;
};
inline std::array<double,3> element_inventory(const Particles& p){
 // Fe, Ni, S; compound packets contain their stoichiometric constituents.
 std::array<double,3> a{};
 for(std::size_t i=0;i<p.size();++i){
  const auto id=static_cast<unsigned>(p.c[9][i]);const double m=p.c[0][i];
  if(id==0)a[0]+=m;else if(id==3)a[1]+=m;else if(id==5)a[2]+=m;
  else if(id==7||id==8){const auto& r=reaction_rules[id-7];const double metal=m/(1+r.ratio);
   a[id-7]+=metal;a[2]+=m-metal;}
 }
 return a;
}
inline ReactionReport thermal_react(Particles& p,std::size_t max_events=32){
 ReactionReport report;
 if(max_events==0||p.size()<2)return report;
 const auto model=p.energy_model;
 struct Candidate {std::size_t a,b;unsigned rule;double d;};
 std::vector<Candidate> candidates;
 std::vector<bool> eligible(p.size());
 for(std::size_t i=0;i<p.size();++i){
  const auto id=static_cast<unsigned>(p.c[9][i]);
  if(id!=0&&id!=3&&id!=5)continue;
  eligible[i]=model_temperature(p.c[5][i],id,model)>=650;
  if(model==ThermalModel::absolute_phase&&phase_state(p.c[5][i],id).gas>0)eligible[i]=false;
 }
 for(std::size_t i=0;i<p.size();++i){
  const auto id=static_cast<unsigned>(p.c[9][i]);
  if(!eligible[i]||(id!=0&&id!=3))continue;
  Candidate best{i,p.size(),id==0?0u:1u,1};
  for(std::size_t j=0;j<p.size();++j){
   if(!eligible[j]||p.c[9][j]!=5)continue;
   const double h=.5*p.c[6][i]+.5*p.c[6][j];
   const double d=std::hypot(p.c[1][i]-p.c[1][j],p.c[2][i]-p.c[2][j])/h;
   if(d<=.85&&d<best.d){best.b=j;best.d=d;}
  }
  if(best.b!=p.size())candidates.push_back(best);
 }
 if(candidates.empty())return report;
 std::sort(candidates.begin(),candidates.end(),[](auto a,auto b){
  return std::tie(a.d,a.a,a.b)<std::tie(b.d,b.a,b.b);
 });
 auto next=p;const auto density=direct(p).rho;
 std::vector<bool> used(p.size());std::vector<std::size_t> products;
 auto reference=[&](unsigned id){return model==ThermalModel::absolute_phase?
  phase_energy_interval(thermal_reference_kelvin,id).low:0.;};
 auto convert=[&](std::size_t i,double mass,const ReactionRule& rule){
  Packet q{};for(unsigned k=0;k<10;++k)q[k]=p.c[k][i];
  const auto old=static_cast<unsigned>(q[9]);q[0]=mass;
  const double shift=reference(rule.product)-reference(old);
  q[5]+=shift+rule.heat_si/specific_energy_si;
  report.reference_shift+=mass*shift;report.heat+=mass*rule.heat_si/specific_energy_si;
  const double old_ratio=std::max(1.,density[i]/q[7]);
  const double cold=q[8]*(std::log(old_ratio)+1/old_ratio-1);
  q[8]*=material_stiffness[rule.product]/material_stiffness[old];
  if(cold>0&&q[8]>0){
   const double target=cold/q[8];double lo=0,hi=std::max(1.,target+1);
   for(int k=0;k<64;++k){const double mid=lo+(hi-lo)*.5;
    if(mid+std::exp(-mid)-1>target)hi=mid;else lo=mid;}
   q[7]=std::max(1e-30,density[i]*std::exp(-(lo+(hi-lo)*.5)));
  }
  q[9]=rule.product;
  return q;
 };
 auto install=[&](std::size_t i,double residual,const Packet& q){
  if(residual>0){
   next.c[0][i]=residual;products.push_back(next.size());
   for(unsigned k=0;k<10;++k)next.c[k].push_back(q[k]);
  }else{
   products.push_back(i);for(unsigned k=0;k<10;++k)next.c[k][i]=q[k];
  }
 };
 for(auto c:candidates){
  if(report.events>=max_events)break;
  if(used[c.a]||used[c.b])continue;
  const auto& rule=reaction_rules[c.rule];
  const double a=p.c[0][c.a],b=p.c[0][c.b];
  const double am=std::min(a,b/rule.ratio),bm=std::min(b,am*rule.ratio);
  const double ar=a-am,br=b-bm;
  // Do not create tiny numerical fragments; skip strongly unequal packets
  // rather than destroying their mass or elemental inventory.
  const bool sa=ar>1e-12*a,sb=br>1e-12*b;
  if((sa&&ar<.05*a)||(sb&&br<.05*b)||am<.05*a||bm<.05*b||
     next.size()+sa+sb>65536)continue;
  const auto qa=convert(c.a,sa?am:a,rule),qb=convert(c.b,sb?bm:b,rule);
  install(c.a,sa?ar:0,qa);install(c.b,sb?br:0,qb);
  report.products[c.rule]+=qa[0]+qb[0];++report.events;used[c.a]=used[c.b]=true;
 }
 if(!report.events)return report;
 const double before=energy_components(p).total(),after=energy_components(next).total();
 double pm=0;for(auto i:products)pm+=next.c[0][i];
 const double correction=before+report.heat+report.reference_shift-after,du=correction/pm;
 if(!std::isfinite(du)||std::abs(correction)>.25*report.heat)return {.rejected=true};
 for(auto i:products)if(!std::isfinite(next.c[5][i]+du)||next.c[5][i]+du<0)return {.rejected=true};
 for(auto i:products)next.c[5][i]+=du;
 report.numerical_correction=correction;p=std::move(next);return report;
}
// Optional reaction clock; thermal reactions execute on simulated time,
// not frame rate. Each accepted step ends no later than the next event.
struct ReactionClock {double interval=.01,elapsed=0;std::size_t max_events=32;};
inline double reactive_hydro_step(Particles& p,double max_dt,ReactionClock& clock,
 double diffusivity,ThermalWork mode,const RadiationEnvironment* radiation=nullptr,
 RadiationBudget* radiation_budget=nullptr,ReactionReport* reaction_report=nullptr){
 if(!std::isfinite(clock.interval)||clock.interval<=1e-12||
    !std::isfinite(clock.elapsed)||clock.elapsed<0||clock.elapsed>=clock.interval)
  throw std::invalid_argument("reaction clock");
 auto next=p;RadiationBudget rad;ReactionReport reaction;
 const double remaining=clock.interval-clock.elapsed;
 const double dt=hydro_step(next,std::min(max_dt,remaining),diffusivity,mode,radiation,&rad);
 if(dt==0)return 0;
 double elapsed=clock.elapsed+dt;
 // Snap only within the integrator's minimum accepted timestep.
 if(dt>=remaining||clock.interval-elapsed<=1e-12){
  reaction=thermal_react(next,clock.max_events);elapsed=0;
 }
 p=std::move(next);clock.elapsed=elapsed;
 if(radiation_budget)*radiation_budget=rad;
 if(reaction_report)*reaction_report=reaction;
 return dt;
}
}
