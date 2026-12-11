#include "astra/thermal_chemistry.hpp"
#include "astra/thermal_radiation.hpp"
#include <iostream>
#include <numeric>
using namespace astra;
int main(){
 Particles p({{2e-6,-.00004,0,.001,.001,1e-8,.00005,.1,.001,0},{1e-6,.00004,0,-.002,-.002,2e-8,.00006,.1,.002,1},{3e-7,0,.0001,.001,0,0,.00003,.1,.001,5}});
 auto close=[](double a,double b){return std::isfinite(a)&&std::abs(a-b)<=1e-10*std::max(std::abs(b),1e-15);};
 auto f=hydro(p,ThermalWork::shared_legacy);auto e=energy_components(p);auto c=conserved(p);
 const double ax[]={-10.52385510454435,21.05048436470134,-.009247185375469154},ay[]={.0068766489085723,.006817908785542734,-.06857068867562445},du[]={.00017972825927174593,.00035945651854349186,0};
 for(int i=0;i<3;++i)if(!close(f.geometry.ax[i],ax[i])||!close(f.geometry.ay[i],ay[i])||!close(f.du[i],du[i]))return 1;
 if(!close(e.total(),2.8794503043636286e-8)||!close(e.compression,2.879788960574471e-8))return 2;
 if(!close(hydro_step(p,.01,0,ThermalWork::shared_legacy),.00011384199576606166))return 3;
 const double expected[3][5]={{-.00003995435258531139,1.138865564509892e-7,-.00019748032436005714,.0010033431576882304,2.1107392184643294e-8},{.00003990872314715115,-2.2763981148319298e-7,.000395279049193383,-.0020043441580577977,4.221478436928659e-8},{1.1378207400482861e-7,.00009999955566193739,.000998938665089104,-.000007807191062210461,0}};
 for(int i=0;i<3;++i)for(int k=0;k<5;++k)if(!close(p.c[k+1][i],expected[i][k])){std::cerr<<i<<" "<<k<<" "<<p.c[k+1][i]<<"\n";return 4;}
 auto d=conserved(p);for(int i=0;i<4;++i)if(std::abs(c[i]-d[i])>1e-20)return 5;
 auto saved=p.c;if(hydro_step(p,1e-13)!=0||p.c!=saved)return 6;
 Particles cold({{1e-6,0,0,0,0,0,.001,1,0,0},{1e-6,0,0,0,0,0,.001,1,0,0}});
 auto z=hydro(cold);
 for(int i=0;i<2;++i)if(z.limiter[i]!=0||z.du[i]!=0||z.geometry.ax[i]!=0||z.geometry.ay[i]!=0)return 7;
 Particles hot({{2e-6,0,0,0,0,3,.001,1,0,0},{1e-6,.0001,0,0,0,0,.001,1,0,0},{1e-6,.1,0,0,0,7,.001,1,0,0}});
 auto before=energy_components(hot).thermal;
 thermal_diffusion(hot,1,1);
 if(!close(energy_components(hot).thermal,before)||!close(hot.c[5][0],2)||!close(hot.c[5][1],2)||hot.c[5][2]!=7)return 8;
 auto state=hot.c;
 thermal_diffusion(hot,0,1);
 if(hot.c!=state)return 9;
 try{thermal_diffusion(hot,1,-1);return 10;}catch(const std::invalid_argument&){}
 // Material-specific temperature, units, and conservative heterogeneous conduction.
 for(unsigned k=0;k<heat_capacity_si.size();++k){
  if(!close(thermal_temperature(thermal_specific_energy(900,k),k),900))return 11;
  if(thermal_temperature(0,k)!=thermal_reference_kelvin)return 12;
 }
 const double iron=thermal_specific_energy(1200,0),water=thermal_specific_energy(500,2);
 // Iron starts hotter even though its specific energy is lower than water's.
 if(!(iron<water))return 13;
 Particles mixed({{2e-6,0,0,0,0,iron,.001,1,0,0},{1e-6,.0001,0,0,0,water,.001,1,0,2}});
 const double initial=energy_components(mixed).thermal;
 const double eq=(2*450*1200+4184*500.)/(2*450+4184);
 thermal_diffusion(mixed,1,1);
 if(!close(energy_components(mixed).thermal,initial)||
    !close(thermal_temperature(mixed.c[5][0],0),eq)||
    !close(thermal_temperature(mixed.c[5][1],2),eq))return 14;
 auto equilibrium=mixed.c[5];thermal_diffusion(mixed,1,1);
 for(int i=0;i<2;++i)if(!close(mixed.c[5][i],equilibrium[i]))return 15;
 // Partial relaxation must be monotone and semigroup-consistent for an isolated pair.
 Particles pair({{2e-6,0,0,0,0,iron,.001,1,0,0},{1e-6,.0001,0,0,0,water,.001,1,0,2}});
 auto subdivided=pair;thermal_diffusion(pair,.1,1e-6);
 for(int i=0;i<10;++i)thermal_diffusion(subdivided,.01,1e-6);
 if(!close(pair.c[5][0],subdivided.c[5][0])||!close(pair.c[5][1],subdivided.c[5][1])||
    !close(energy_components(pair).thermal,initial))return 16;
 const double ti=thermal_temperature(pair.c[5][0],0),tj=thermal_temperature(pair.c[5][1],2);
 if(!(ti<1200&&ti>eq&&tj>500&&tj<eq))return 17;
 // Repeated mixed-material conduction cannot create energy or negative u.
 Particles many({{1e-6,0,0,0,0,iron,.001,1,0,0},{2e-6,.0001,0,0,0,water,.001,1,0,2},{3e-6,.0002,0,0,0,0,.001,1,0,3}});
 const double total=energy_components(many).thermal;
 for(int i=0;i<1000;++i)thermal_diffusion(many,.01,1e-6);
 if(!close(energy_components(many).thermal,total))return 18;
 for(double u:many.c[5])if(!std::isfinite(u)||u<0)return 19;
 try{thermal_specific_energy(200,0);return 20;}catch(const std::invalid_argument&){}
 // Expanding hot/cold pair: only the hot material supplies pressure work.
 Particles expanding({{1e-6,-.0002,0,-.0001,0,1e-8,.001,1,0,0},{2e-6,.0002,0,.0001,0,0,.001,1,0,2}});
 auto local=hydro(expanding),legacy=hydro(expanding,ThermalWork::shared_legacy);
 if(!(local.du[0]<0)||local.du[1]!=0||!(legacy.du[1]<0))return 21;
 // The redistribution must not alter total instantaneous thermal work.
 double local_work=0,legacy_work=0;
 for(int i=0;i<2;++i){local_work+=expanding.c[0][i]*local.du[i];legacy_work+=expanding.c[0][i]*legacy.du[i];}
 if(!close(local_work,legacy_work))return 22;
 // Check energy-rate cancellation against the hydrodynamic force alone.
 auto grav=direct(expanding);double kinetic_rate=0;
 for(int i=0;i<2;++i)kinetic_rate+=expanding.c[0][i]*(expanding.c[3][i]*(local.geometry.ax[i]-grav.ax[i])+expanding.c[4][i]*(local.geometry.ay[i]-grav.ay[i]));
 if(!close(kinetic_rate,-local_work))return 23;
 auto copy=expanding;
 if(!(hydro_step(expanding,.001)>0)||expanding.c[5][1]!=0||expanding.c[5][0]<0)return 24;
 if(hydro_step(copy,0)!=0)return 25;
 // Compression deposits nonnegative viscous energy even in cold materials.
 Particles compressing({{1e-6,-.0002,0,.001,0,0,.001,1,0,0},{2e-6,.0002,0,-.001,0,0,.001,1,0,2}});
 auto heated=hydro(compressing);
 if(!(heated.du[0]>0&&heated.du[1]>0))return 26;
 if(!(hydro_step(compressing,.0001)>0)||!(compressing.c[5][0]>0&&compressing.c[5][1]>0))return 27;
 // Explicit surface radiation: energy loss/gain matches the signed ledger.
 Particles radiant({{1e-20,0,0,0,0,thermal_specific_energy(1000,0),.001,1,0,0},
                    {2e-20,.1,0,0,0,thermal_specific_energy(400,2),.001,1,0,2},
                    {3e-20,.2,0,0,0,thermal_specific_energy(1000,1),.001,1,0,1}});
 RadiationEnvironment env{600,{{1e6,.8},{1e6,.9},{1e6,0}}};
 auto old=radiant.c[5];double rad_initial=energy_components(radiant).thermal;
 auto exchange=thermal_radiation(radiant,1,env);
 if(!(exchange.emitted>0&&exchange.absorbed>0)||radiant.c[5][2]!=old[2])return 28;
 const double hot_t=thermal_temperature(radiant.c[5][0],0),cold_t=thermal_temperature(radiant.c[5][1],2);
 if(!(hot_t<1000&&hot_t>=600&&cold_t>400&&cold_t<=600))return 29;
 const double rad_final=energy_components(radiant).thermal;
 if(std::abs(rad_final-rad_initial-exchange.net())>1e-12*rad_initial)return 30;
 auto still=radiant.c;
 auto no_exchange=thermal_radiation(radiant,0,env);
 if(radiant.c!=still||no_exchange.net()!=0)return 31;
 env.background_kelvin=0;
 exchange=thermal_radiation(radiant,1e15,env);
 if(exchange.reference_floor!=2||radiant.c[5][0]!=0||radiant.c[5][1]!=0)return 32;
 env.surface[2].emissivity=2;still=radiant.c;
 try{thermal_radiation(radiant,1,env);return 33;}catch(const std::invalid_argument&){}
 if(radiant.c!=still)return 34;
 // The hydro step must apply the boundary over its accepted duration only.
 Particles exposed({{1e-20,0,0,0,0,thermal_specific_energy(1000,0),.001,1,0,0}});
 auto isolated=exposed;RadiationEnvironment boundary{500,{{1e6,.8}}};
 RadiationBudget step_budget;
 const double accepted=hydro_step(exposed,.01,0,ThermalWork::local,&boundary,&step_budget);
 if(!(accepted>0))return 35;
 auto expected_budget=thermal_radiation(isolated,accepted,boundary);
 if(exposed.c[5]!=isolated.c[5]||step_budget.emitted!=expected_budget.emitted)return 36;
 // Absolute caloric model: temperatures, phase fractions and latent reservoirs.
 constexpr auto phase_model=ThermalModel::absolute_phase;
 const auto melt=phase_energy_interval(273.15,2),boil=phase_energy_interval(373.15,2);
 auto melting=phase_state(std::midpoint(melt.low,melt.high),2);
 auto boiling=phase_state(std::midpoint(boil.low,boil.high),2);
 if(melting.phase!=Phase::melting||!close(melting.liquid,.5)||melting.kelvin!=273.15||
    boiling.phase!=Phase::boiling||!close(boiling.gas,.5)||boiling.kelvin!=373.15)return 37;
 if(!close((melt.high-melt.low)*specific_energy_si,334000)||
    !close((boil.high-boil.low)*specific_energy_si,2256000))return 38;
 if(model_temperature(0,2,phase_model)!=0||phase_state(0,2).phase!=Phase::solid)return 39;
 for(unsigned id=0;id<9;++id)for(double t:{0.,100.,250.,298.15,400.,1000.,2000.,4000.}){
  auto range=phase_energy_interval(t,id);
  if(!close(model_temperature(range.low,id,phase_model),t)||
     !close(model_temperature(range.high,id,phase_model),t))return 40;
 }
 Particles migrated({{1e-6,0,0,0,0,thermal_specific_energy(500,2),.001,1,0,2}});
 migrate_legacy_thermal(migrated);
 if(!close(model_temperature(migrated.c[5][0],2,phase_model),500)||migrated.energy_model!=phase_model)return 41;
 try{migrate_legacy_thermal(migrated);return 51;}catch(const std::invalid_argument&){}
 // Identical temperatures with different phase fractions must not exchange heat.
 Particles plateau({{1e-6,0,0,0,0,melt.low,.001,1,0,2},{2e-6,.0001,0,0,0,std::midpoint(melt.low,melt.high),.001,1,0,2}},phase_model);
 auto unchanged=plateau.c;thermal_diffusion(plateau,1,1,phase_model);
 if(plateau.c!=unchanged)return 42;
 // Mixed-material transfer stops at equilibrium even inside a latent plateau.
 const double water_ice=melt.low*.95,iron_hot=phase_energy_interval(400,0).low;
 Particles latent({{1e-6,0,0,0,0,water_ice,.001,1,0,2},{1e-6,.0001,0,0,0,iron_hot,.001,1,0,0}},phase_model);
 double latent_total=energy_components(latent).thermal;
 thermal_diffusion(latent,1,1,phase_model);
 auto water_final=phase_state(latent.c[5][0],2);
 if(water_final.phase!=Phase::melting||!close(water_final.kelvin,273.15)||
    !close(model_temperature(latent.c[5][1],0,phase_model),273.15)||
    std::abs(energy_components(latent).thermal-latent_total)>1e-12*latent_total)return 43;
 // Radiation can remove latent heat while the temperature stays fixed.
 Particles phase_rad({{1e-20,0,0,0,0,std::midpoint(melt.low,melt.high),.001,1,0,2}},phase_model);
 RadiationEnvironment space{100,{{1e6,1}}};
 auto rad_old=phase_rad.c[5][0];
 auto rad_phase=thermal_radiation(phase_rad,.01,space,phase_model);
 if(!(rad_phase.emitted>0&&phase_rad.c[5][0]<rad_old)||
    phase_state(phase_rad.c[5][0],2).phase!=Phase::melting)return 44;
 thermal_radiation(phase_rad,1e15,space,phase_model);
 if(!close(model_temperature(phase_rad.c[5][0],2,phase_model),100))return 45;
 // Pressure excludes latent energy; increasing the melt fraction does not
 // raise the thermal pressure at fixed density in this effective closure.
 if(!close(pressure_energy(melt.low,2,ThermalWork::phase_aware),
           pressure_energy(std::midpoint(melt.low,melt.high),2,ThermalWork::phase_aware)))return 46;
 Particles phase_step({{1e-20,0,0,0,0,phase_energy_interval(200,2).low,.001,1,0,2}},phase_model);
 RadiationBudget phase_budget;
 if(!(hydro_step(phase_step,.01,0,ThermalWork::phase_aware,&space,&phase_budget)>0)||
    !(phase_budget.emitted>0)||model_temperature(phase_step.c[5][0],2,phase_model)>=200)return 47;
 // Pure vapour uses the ideal-gas specific pressure, with a continuous
 // blend from condensed to gas at the endpoints of vaporization.
 const double steam=phase_energy_interval(500,2).low;
 const double ideal=8.314462618/.01801528*500/specific_energy_si;
 if(!close(thermal_pressure_specific(steam,2,ThermalWork::phase_aware),ideal)||
    thermal_sound_squared(steam,2,ThermalWork::phase_aware)<ideal)return 48;
 const double pb=thermal_pressure_specific(boil.low,2,ThermalWork::phase_aware),
              pe=thermal_pressure_specific(boil.high,2,ThermalWork::phase_aware),
              pm=thermal_pressure_specific(std::midpoint(boil.low,boil.high),2,ThermalWork::phase_aware);
 if(!close(pm,std::midpoint(pb,pe)))return 49;
 // Smaller-mass parameterization resolves heat exchange at extreme ratios.
 double light=phase_energy_interval(100,2).low,heavy=phase_energy_interval(200,2).low;
 phase_pair_relax(heavy,light,1e-6,1e-24,2,2,1);
 if(!close(model_temperature(light,2,phase_model),200)||
    !close(model_temperature(heavy,2,phase_model),200))return 50;
 // Reject accidental reinterpretation of an absolute-energy particle packet.
 try{hydro(migrated);return 52;}catch(const std::invalid_argument&){}
 try{thermal_diffusion(migrated,1,1);return 53;}catch(const std::invalid_argument&){}
 try{thermal_radiation(migrated,1,space);return 54;}catch(const std::invalid_argument&){}
 try{hydro_step(migrated,.01);return 55;}catch(const std::invalid_argument&){}
 auto ledger=energy_components(plateau);
 if(!(ledger.latent>0)||std::abs(ledger.sensible+ledger.latent-ledger.thermal)>1e-13*ledger.thermal)return 56;
 // Compare implicit radiative cooling to the exact constant-capacity solution
 // T(t)=(T0^-3+3*sigma*A*t/(m*cp))^-1/3 for a zero-K background.
 Particles base({{1e-20,0,0,0,0,phase_energy_interval(200,2).low,.001,1,0,2}},phase_model);
 RadiationEnvironment vacuum{0,{{1e10,1}}};
 const double duration=.1,initial_rad=energy_components(base).thermal;
 const double analytic=std::pow(std::pow(200.,-3)+3*stefan_boltzmann*1e10*duration*DAY/
  (1e-20*solar_mass_kg*2090),-1./3);
 auto radiate=[&](int count){
  auto q=base;double net=0;
  for(int n=0;n<count;++n)net+=thermal_radiation(q,duration/count,vacuum,phase_model).net();
  const double error=std::abs(energy_components(q).thermal-initial_rad-net);
  return std::array<double,2>{std::abs(model_temperature(q.c[5][0],2,phase_model)-analytic),error};
 };
 auto coarse=radiate(10),fine=radiate(100),finer=radiate(1000);
 if(!(finer[0]<fine[0]&&fine[0]<coarse[0]&&finer[0]<.1)||
    finer[1]>1e-12*initial_rad)return 57;
 // Closed, expanding two-particle system: fixed duration and convergence of
 // the pressure-work exchange between kinetic and thermal reservoirs.
 Particles closed({{1e-16,-.0002,0,-.0001,0,steam,.001,1,0,2},
                   {1e-16,.0002,0,.0001,0,steam,.001,1,0,2}},phase_model);
 const double e0=energy_components(closed).total();
 auto run_closed=[&](int count){
  auto q=closed;
  for(int n=0;n<count;++n)if(hydro_step(q,.1/count,0,ThermalWork::phase_aware)!=.1/count)
   return std::numeric_limits<double>::infinity();
  return std::abs(energy_components(q).total()-e0)/std::abs(e0);
 };
 const double cerror=run_closed(100),ferror=run_closed(200);
 if(!std::isfinite(cerror)||!std::isfinite(ferror)||ferror>1e-3||
    ferror>cerror+1e-13)return 58;
 // Chemical conversion must conserve mass, elemental inventory and the
 // thermal/mechanical ledger after explicit reference and reaction terms.
 const auto& rule=reaction_rules[0];
 Particles reagents({{1e-20,0,0,0,0,phase_energy_interval(700,0).low,.001,1,0,0},
                     {1e-20*rule.ratio*2,.0001,0,0,0,phase_energy_interval(700,5).low,.001,1,0,5}},phase_model);
 auto initial_elements=element_inventory(reagents);
 const double react_initial=energy_components(reagents).total();
 auto initial_momentum=conserved(reagents);
 auto report=thermal_react(reagents);
 if(report.rejected||report.events!=1||reagents.size()!=3||
    !(report.heat>0)||report.products[0]<=0)return 59;
 auto final_elements=element_inventory(reagents);
 for(int i=0;i<3;++i)if(std::abs(final_elements[i]-initial_elements[i])>1e-12*initial_momentum[0])return 60;
 auto final_momentum=conserved(reagents);
 for(int i=0;i<4;++i)if(std::abs(final_momentum[i]-initial_momentum[i])>1e-12*initial_momentum[0])return 61;
 if(std::abs(energy_components(reagents).total()-react_initial-report.heat-report.reference_shift)>1e-12*std::abs(react_initial))return 62;
 if(thermal_react(reagents).events!=0)return 63;
 // The event schedule depends only on accepted simulated time.
 Particles timed({{1e-20,0,0,0,0,phase_energy_interval(700,3).low,.001,1,0,3},
                  {1e-20*reaction_rules[1].ratio,.0001,0,0,0,phase_energy_interval(700,5).low,.001,1,0,5}},phase_model);
 ReactionClock clock{.001,0,32};ReactionReport rr;
 if(reactive_hydro_step(timed,.0004,clock,0,ThermalWork::phase_aware,nullptr,nullptr,&rr)!=.0004||rr.events!=0)return 64;
 if(!(reactive_hydro_step(timed,.001,clock,0,ThermalWork::phase_aware,nullptr,nullptr,&rr)>0)||
    clock.elapsed!=0||rr.events!=1||timed.c[9][0]!=8||timed.c[9][1]!=8)return 65;
 std::cout<<"SPH web fixture passed\n";
}
