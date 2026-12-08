/* Astra: conservative SPH cached-pair force kernel.
 * Reproduce with clang 17:
 * clang --target=wasm32 -O3 -msimd128 -ffp-contract=off -fno-fast-math -fno-math-errno -nostdlib -Wl,--no-entry -Wl,--export=hydro_scalar -Wl,--export=hydro_simd -Wl,--export=shear_pairs -Wl,--export=__heap_base -Wl,--export-memory -Wl,--strip-all -o sph-hydro.wasm sph-hydro.c
 */
#include <stdint.h>
#include <wasm_simd128.h>
static inline double max2(double a,double b){return a>b?a:b;}
static inline void hydro(int simd,uint32_t count,const uint32_t *ids,
 const double *geom,const double *kernels,const double *m,const double *vx,
 const double *vy,const double *cs2,const double *rho,const double *pressure,
 const double *tp,const double *ts,const double *lim,double *ax,double *ay,double *du){
 for(uint32_t k=0;k<count;k++){
  const uint32_t i=ids[2*k],j=ids[2*k+1];
  const double dx=geom[4*k],dy=geom[4*k+1],r=geom[4*k+2];
  if(r==0.0)continue;
  const double g=kernels[2*k],muf=kernels[2*k+1];
  double dot;
  if(simd){
   v128_t v=wasm_f64x2_sub(wasm_f64x2_make(vx[i],vy[i]),wasm_f64x2_make(vx[j],vy[j]));
   v128_t prod=wasm_f64x2_mul(v,wasm_f64x2_make(dx,dy));
   dot=wasm_f64x2_extract_lane(prod,0)+wasm_f64x2_extract_lane(prod,1);
  }else{dot=(vx[i]-vx[j])*dx+(vy[i]-vy[j])*dy;}
  const double mu=dot*muf;
  const double vis=dot<0.0?(-__builtin_sqrt(max2(cs2[i],cs2[j])+max2(ts[i],ts[j]))*mu+2.0*mu*mu)/((rho[i]+rho[j])/2.0)*.5*(lim[i]+lim[j]):0.0;
  const double f=-(pressure[i]+pressure[j]+vis)*g,thermal=-(tp[i]+tp[j]+vis)*g,work=-.5*thermal*dot;
  du[i]+=m[j]*work;du[j]+=m[i]*work;
  ax[i]+=m[j]*f*dx;ay[i]+=m[j]*f*dy;
  ax[j]-=m[i]*f*dx;ay[j]-=m[i]*f*dy;
 }
}
#define ARGS uint32_t count,const uint32_t *ids,const double *geom,const double *kernels,const double *m,const double *vx,const double *vy,const double *cs2,const double *rho,const double *pressure,const double *tp,const double *ts,const double *lim,double *ax,double *ay,double *du
#define PASS count,ids,geom,kernels,m,vx,vy,cs2,rho,pressure,tp,ts,lim,ax,ay,du
void hydro_scalar(ARGS){hydro(0,PASS);}
void hydro_simd(ARGS){hydro(1,PASS);}
/* Exact ordered pair accumulation for Balsara shear and CFL signal. */
void shear_pairs(uint32_t count,const uint32_t *ids,const double *geom,
 const double *kernels,const double *m,const double *vx,const double *vy,
 const double *sound,double *div,double *curl,double *signal,uint32_t with_signal){
 for(uint32_t k=0;k<count;k++){
  const uint32_t i=ids[2*k],j=ids[2*k+1];
  const double dx=geom[4*k],dy=geom[4*k+1],r=geom[4*k+2];
  if(r==0.0)continue;
  const double g=kernels[2*k],x=vx[j]-vx[i],y=vy[j]-vy[i];
  const double dot=x*dx+y*dy,d=dot*g,z=(y*dx-x*dy)*g;
  div[i]+=m[j]*d;div[j]+=m[i]*d;curl[i]+=m[j]*z;curl[j]+=m[i]*z;
  if(with_signal){const double s=.5*(sound[i]+sound[j])+1.5*max2(0.0,dot/r);signal[i]=max2(signal[i],s);signal[j]=max2(signal[j],s);}
 }
}
