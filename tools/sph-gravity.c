/* Astra flat symmetric dual-tree gravity, reference operation order.
 * Compile with clang 17:
 * clang --target=wasm32 -O3 -ffp-contract=off -fno-fast-math -fno-math-errno -nostdlib -Wl,--no-entry -Wl,-z,stack-size=131072 -Wl,--export=gravity_flat -Wl,--export=__heap_base -Wl,--export-memory -Wl,--strip-all -o sph-gravity.wasm sph-gravity.c
 */
#include <stdint.h>
typedef struct {
 const uint32_t *ids,*ranges; const int32_t *children; const uint8_t *degree;
 double *d; const double *m,*x,*y,*h; double *ax,*ay;
 double G,theta,E; uint64_t exact,approx; uint32_t force;
} Gravity;
static inline void pair(Gravity *c,uint32_t i,uint32_t j){
 const double dx=c->x[j]-c->x[i],dy=c->y[j]-c->y[i],soft=.2*(c->h[i]+c->h[j]),d2=dx*dx+dy*dy+soft*soft,r=__builtin_sqrt(d2),mi=c->m[i],mj=c->m[j];
 c->E-=c->G*mi*mj/r;c->exact++;
 if(c->force){const double f=c->G/(d2*r);c->ax[i]+=f*mj*dx;c->ay[i]+=f*mj*dy;c->ax[j]-=f*mi*dx;c->ay[j]-=f*mi*dy;}
}
static void visit(Gravity *c,uint32_t a,uint32_t b){
 const uint32_t ak=a*12,bk=b*12,ac=a*4,bc=b*4,ar=a*2,br=b*2;
 const uint32_t ga=c->degree[a],gb=c->degree[b];double *d=c->d;
 if(a==b){
  if(!ga){for(uint32_t i=c->ranges[ar];i<c->ranges[ar+1];i++)for(uint32_t j=i+1;j<c->ranges[ar+1];j++)pair(c,c->ids[i],c->ids[j]);}
  else for(uint32_t i=0;i<ga;i++)for(uint32_t j=i;j<ga;j++)visit(c,c->children[ac+i],c->children[ac+j]);
  return;
 }
 const double dx=d[bk+1]-d[ak+1],dy=d[bk+2]-d[ak+2],d2=dx*dx+dy*dy,size=d[ak+9]+d[bk+9],hm=d[ak+4]+d[bk+4];
 if(c->theta>0&&d2>0&&size*size<c->theta*c->theta*d2&&d2>4*(hm*hm)){
  const double soft=.2*(d[ak+3]+d[bk+3]),s2=d2+soft*soft,r=__builtin_sqrt(s2);
  c->E-=c->G*d[ak]*d[bk]/r;c->approx++;
  if(c->force){const double f=c->G/(s2*r);d[ak+10]+=f*d[bk]*dx;d[ak+11]+=f*d[bk]*dy;d[bk+10]-=f*d[ak]*dx;d[bk+11]-=f*d[ak]*dy;}
  return;
 }
 if(!ga&&!gb){for(uint32_t i=c->ranges[ar];i<c->ranges[ar+1];i++)for(uint32_t j=c->ranges[br];j<c->ranges[br+1];j++)pair(c,c->ids[i],c->ids[j]);}
 else if(ga&&(!gb||d[ak+9]>=d[bk+9]))for(uint32_t k=0;k<ga;k++)visit(c,c->children[ac+k],b);
 else for(uint32_t k=0;k<gb;k++)visit(c,a,c->children[bc+k]);
}
static void spread(Gravity *c,uint32_t a,double x,double y){
 x+=c->d[a*12+10];y+=c->d[a*12+11];
 if(!c->degree[a])for(uint32_t i=c->ranges[a*2];i<c->ranges[a*2+1];i++){c->ax[c->ids[i]]+=x;c->ay[c->ids[i]]+=y;}
 else for(uint32_t k=0;k<c->degree[a];k++)spread(c,c->children[a*4+k],x,y);
}
void gravity_flat(uint32_t used,const uint32_t *ids,double *data,const uint32_t *ranges,const int32_t *children,const uint8_t *degree,const double *m,const double *x,const double *y,const double *h,double *ax,double *ay,double *stats,double G,double theta,uint32_t force){
 Gravity c={ids,ranges,children,degree,data,m,x,y,h,ax,ay,G,theta,0.0,0,0,force};
 if(force)for(uint32_t a=0;a<used;a++){data[a*12+10]=0.0;data[a*12+11]=0.0;}
 visit(&c,0,0);if(force)spread(&c,0,0.0,0.0);
 stats[0]=c.E;stats[1]=(double)c.exact;stats[2]=(double)c.approx;
}
