/* Experimental symmetric quadrupole, same operation order as JS reference.
 * Build with clang --target=wasm32 -O3 -ffp-contract=off -fno-fast-math
 * -nostdlib -Wl,--no-entry -Wl,-z,stack-size=131072
 * -Wl,--export=quadrupole_flat -Wl,--export=__heap_base
 * -Wl,--export-memory -Wl,--strip-all -o sph-quadrupole.wasm tools/sph-quadrupole.c
 */
#include <stdint.h>
typedef struct {
 const uint32_t *ids,*ranges; const int32_t *children; const uint8_t *degree;
 const double *d,*m,*x,*y,*h; double *ax,*ay,*cov,*local;
 double G,theta,E; uint64_t exact,approx; uint32_t force;
} Gravity;
static inline void pair(Gravity *c,uint32_t i,uint32_t j){
 const double dx=c->x[j]-c->x[i],dy=c->y[j]-c->y[i],soft=.2*(c->h[i]+c->h[j]),d2=dx*dx+dy*dy+soft*soft,r=__builtin_sqrt(d2),mi=c->m[i],mj=c->m[j];
 c->E-=c->G*mi*mj/r;c->exact++;
 if(c->force){const double f=c->G/(d2*r);c->ax[i]+=f*mj*dx;c->ay[i]+=f*mj*dy;c->ax[j]-=f*mi*dx;c->ay[j]-=f*mi*dy;}
}

static void covariance(Gravity *c,uint32_t used){
 const double *d=c->d;
 for(uint32_t a=used;a-->0;){
  const uint32_t k=a*12,q=a*3;const double M=d[k],X=d[k+1],Y=d[k+2];double xx=0,xy=0,yy=0;
  if(c->degree[a])for(uint32_t j=0;j<c->degree[a];j++){const uint32_t b=c->children[a*4+j],l=b*12,t=b*3;const double m=d[l],dx=d[l+1]-X,dy=d[l+2]-Y;xx+=m*(c->cov[t]+dx*dx);xy+=m*(c->cov[t+1]+dx*dy);yy+=m*(c->cov[t+2]+dy*dy);}
  else for(uint32_t j=c->ranges[a*2];j<c->ranges[a*2+1];j++){const uint32_t b=c->ids[j];const double dx=c->x[b]-X,dy=c->y[b]-Y;xx+=c->m[b]*dx*dx;xy+=c->m[b]*dx*dy;yy+=c->m[b]*dy*dy;}
  c->cov[q]=xx/M;c->cov[q+1]=xy/M;c->cov[q+2]=yy/M;
 }
}
static void visit(Gravity *c,uint32_t a,uint32_t b){
 const uint32_t ak=a*12,bk=b*12,ac=a*4,bc=b*4,ar=a*2,br=b*2,ga=c->degree[a],gb=c->degree[b];const double *d=c->d;
 if(a==b){if(!ga){for(uint32_t i=c->ranges[ar];i<c->ranges[ar+1];i++)for(uint32_t j=i+1;j<c->ranges[ar+1];j++)pair(c,c->ids[i],c->ids[j]);}else for(uint32_t i=0;i<ga;i++)for(uint32_t j=i;j<ga;j++)visit(c,c->children[ac+i],c->children[ac+j]);return;}
 const double dx=d[bk+1]-d[ak+1],dy=d[bk+2]-d[ak+2],d2=dx*dx+dy*dy,size=d[ak+9]+d[bk+9],hm=d[ak+4]+d[bk+4];
 if(c->theta>0&&d2>0&&size*size<c->theta*c->theta*d2&&d2>4*(hm*hm)){
  const double M=d[ak],N=d[bk],soft=.2*(d[ak+3]+d[bk+3]),s2=d2+soft*soft,R=__builtin_sqrt(s2),i3=1/(s2*R),i5=i3/s2,i7=i5/s2;
  const uint32_t aq=a*3,bq=b*3;
  const double xx=c->cov[aq]+c->cov[bq],xy=c->cov[aq+1]+c->cov[bq+1],yy=c->cov[aq+2]+c->cov[bq+2],trace=xx+yy,cx=xx*dx+xy*dy,cy=xy*dx+yy*dy,Q=dx*cx+dy*cy,G=c->G;
  c->E+=G*M*N*(-1/R+.5*(trace*i3-3*Q*i5));c->approx++;
  if(c->force){
   const double fx=G*(dx*i3+.5*(-3*trace*dx*i5-6*cx*i5+15*Q*dx*i7)),fy=G*(dy*i3+.5*(-3*trace*dy*i5-6*cy*i5+15*Q*dy*i7));
   const double txx=-G*(i3-3*dx*dx*i5),txy=G*3*dx*dy*i5,tyy=-G*(i3-3*dy*dy*i5);
   const uint32_t al=a*5,bl=b*5;double *l=c->local;
   l[al]+=N*fx;l[al+1]+=N*fy;l[al+2]+=N*txx;l[al+3]+=N*txy;l[al+4]+=N*tyy;
   l[bl]-=M*fx;l[bl+1]-=M*fy;l[bl+2]+=M*txx;l[bl+3]+=M*txy;l[bl+4]+=M*tyy;
  }return;
 }
 if(!ga&&!gb){for(uint32_t i=c->ranges[ar];i<c->ranges[ar+1];i++)for(uint32_t j=c->ranges[br];j<c->ranges[br+1];j++)pair(c,c->ids[i],c->ids[j]);}
 else if(ga&&(!gb||d[ak+9]>=d[bk+9]))for(uint32_t k=0;k<ga;k++)visit(c,c->children[ac+k],b);
 else for(uint32_t k=0;k<gb;k++)visit(c,a,c->children[bc+k]);
}
static void spread(Gravity *c,uint32_t a,double x,double y,double xx,double xy,double yy){
 const uint32_t k=a*12,l=a*5;const double X=c->d[k+1],Y=c->d[k+2];x+=c->local[l];y+=c->local[l+1];xx+=c->local[l+2];xy+=c->local[l+3];yy+=c->local[l+4];
 if(c->degree[a])for(uint32_t j=0;j<c->degree[a];j++){const uint32_t b=c->children[a*4+j];const double dx=c->d[b*12+1]-X,dy=c->d[b*12+2]-Y;spread(c,b,x+xx*dx+xy*dy,y+xy*dx+yy*dy,xx,xy,yy);}
 else for(uint32_t j=c->ranges[a*2];j<c->ranges[a*2+1];j++){const uint32_t i=c->ids[j];const double dx=c->x[i]-X,dy=c->y[i]-Y;c->ax[i]+=x+xx*dx+xy*dy;c->ay[i]+=y+xy*dx+yy*dy;}
}
void quadrupole_flat(uint32_t used,const uint32_t *ids,const double *data,const uint32_t *ranges,const int32_t *children,const uint8_t *degree,const double *m,const double *x,const double *y,const double *h,double *ax,double *ay,double *stats,double *cov,double *local,double G,double theta,uint32_t force){
 Gravity c={ids,ranges,children,degree,data,m,x,y,h,ax,ay,cov,local,G,theta,0.0,0,0,force};
 covariance(&c,used);if(force)for(uint32_t i=0;i<used*5;i++)local[i]=0.0;
 visit(&c,0,0);if(force)spread(&c,0,0.0,0.0,0.0,0.0,0.0);
 stats[0]=c.E;stats[1]=(double)c.exact;stats[2]=(double)c.approx;
}
