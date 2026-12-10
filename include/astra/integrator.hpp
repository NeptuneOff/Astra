#pragma once
#include "astra/reference.hpp"
namespace astra {
// Fixed smoothing lengths; gravity only. No hydro or thermal evolution.
inline double mechanical_energy(const Particles& p) {
 double e=direct(p).gravity;
 for(std::size_t i=0;i<p.size();++i)
  e+=.5*p.c[0][i]*(p.c[3][i]*p.c[3][i]+p.c[4][i]*p.c[4][i]);
 return e;
}
inline void gravity_kdk(Particles& p,double dt) {
 if(!std::isfinite(dt)||dt==0) throw std::invalid_argument("invalid timestep");
 auto a=direct(p);
 auto next=p;
 for(std::size_t i=0;i<p.size();++i){
  next.c[3][i]+=.5*dt*a.ax[i];
  next.c[4][i]+=.5*dt*a.ay[i];
  next.c[1][i]+=dt*next.c[3][i];
  next.c[2][i]+=dt*next.c[4][i];
 }
 a=direct(next);
 for(std::size_t i=0;i<p.size();++i){
  next.c[3][i]+=.5*dt*a.ax[i];
  next.c[4][i]+=.5*dt*a.ay[i];
  for(unsigned k=1;k<=4;++k)
   if(!std::isfinite(next.c[k][i])) throw std::overflow_error("nonfinite KDK state");
 }
 p=std::move(next);
}
}
