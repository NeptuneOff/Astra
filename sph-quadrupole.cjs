"use strict";
// Experimental conservative symmetric quadrupole tree. Not a live backend.
// Expand the softened pair potential about both mass centres. Forces are
// derivatives of that same potential, including covariance derivatives.
// Tree acceptance remains the existing monopole criterion. The topology
// changes discretely, so long-run energy conservation still needs testing.
function quadrupole(root,p,G,theta=.45,ax=null,ay=null){
 let E=0,exact=0,approx=0;if(!root)return {E,exact,approx};
 if(!Number.isFinite(theta)||theta<0)throw Error("Invalid theta");
 if((ax===null)!==(ay===null))throw Error("Both acceleration arrays required");
 const {particleIds:ids,data:d,ranges:r,children:c,degree:g,used}=root;
 const cov=new Float64Array(used*3),local=ax?new Float64Array(used*5):null;
 // Central mass-weighted covariance; positive-semidefinite by construction.
 for(let a=used-1;a>=0;a--){
  const k=a*12,q=a*3,M=d[k],X=d[k+1],Y=d[k+2];let xx=0,xy=0,yy=0;
  if(g[a])for(let j=0;j<g[a];j++){const b=c[a*4+j],l=b*12,t=b*3,m=d[l],dx=d[l+1]-X,dy=d[l+2]-Y;xx+=m*(cov[t]+dx*dx);xy+=m*(cov[t+1]+dx*dy);yy+=m*(cov[t+2]+dy*dy)}
  else for(let j=r[a*2];j<r[a*2+1];j++){const b=p[ids[j]],dx=b[1]-X,dy=b[2]-Y;xx+=b[0]*dx*dx;xy+=b[0]*dx*dy;yy+=b[0]*dy*dy}
  cov[q]=xx/M;cov[q+1]=xy/M;cov[q+2]=yy/M
 }
 function pair(i,j){const a=p[i],b=p[j],dx=b[1]-a[1],dy=b[2]-a[2],soft=.2*(a[6]+b[6]),d2=dx*dx+dy*dy+soft*soft,rr=Math.sqrt(d2);E-=G*a[0]*b[0]/rr;exact++;if(ax){const f=G/(d2*rr);ax[i]+=f*b[0]*dx;ay[i]+=f*b[0]*dy;ax[j]-=f*a[0]*dx;ay[j]-=f*a[0]*dy}}
 function visit(a,b){
  const ak=a*12,bk=b*12,ac=a*4,bc=b*4,ar=a*2,br=b*2;
  if(a===b){if(!g[a]){for(let i=r[ar];i<r[ar+1];i++)for(let j=i+1;j<r[ar+1];j++)pair(ids[i],ids[j])}else for(let i=0;i<g[a];i++)for(let j=i;j<g[a];j++)visit(c[ac+i],c[ac+j]);return}
  const dx=d[bk+1]-d[ak+1],dy=d[bk+2]-d[ak+2],d2=dx*dx+dy*dy,size=d[ak+9]+d[bk+9];
  if(theta>0&&d2>0&&size*size<theta*theta*d2&&d2>4*(d[ak+4]+d[bk+4])**2){
   const M=d[ak],N=d[bk],soft=.2*(d[ak+3]+d[bk+3]),s2=d2+soft*soft,R=Math.sqrt(s2),i3=1/(s2*R),i5=i3/s2,i7=i5/s2,aq=a*3,bq=b*3;
   const xx=cov[aq]+cov[bq],xy=cov[aq+1]+cov[bq+1],yy=cov[aq+2]+cov[bq+2],trace=xx+yy,cx=xx*dx+xy*dy,cy=xy*dx+yy*dy,Q=dx*cx+dy*cy;
   E+=G*M*N*(-1/R+.5*(trace*i3-3*Q*i5));approx++;
   if(local){
    // Gradient w.r.t. separation; opposite net forces on the two nodes.
    const fx=G*(dx*i3+.5*(-3*trace*dx*i5-6*cx*i5+15*Q*dx*i7)),fy=G*(dy*i3+.5*(-3*trace*dy*i5-6*cy*i5+15*Q*dy*i7));
    // Covariance gradient supplies the reciprocal tidal torques. Each
    // node's field is affine about its mass centre, propagated below.
    const txx=-G*(i3-3*dx*dx*i5),txy=G*3*dx*dy*i5,tyy=-G*(i3-3*dy*dy*i5),al=a*5,bl=b*5;
    local[al]+=N*fx;local[al+1]+=N*fy;local[al+2]+=N*txx;local[al+3]+=N*txy;local[al+4]+=N*tyy;
    local[bl]-=M*fx;local[bl+1]-=M*fy;local[bl+2]+=M*txx;local[bl+3]+=M*txy;local[bl+4]+=M*tyy
   }
   return
  }
  if(!g[a]&&!g[b]){for(let i=r[ar];i<r[ar+1];i++)for(let j=r[br];j<r[br+1];j++)pair(ids[i],ids[j])}else if(g[a]&&(!g[b]||d[ak+9]>=d[bk+9]))for(let k=0;k<g[a];k++)visit(c[ac+k],b);else for(let k=0;k<g[b];k++)visit(a,c[bc+k])
 }
 visit(0,0);
 if(local){
  function spread(a,x,y,xx,xy,yy){
   const k=a*12,l=a*5,X=d[k+1],Y=d[k+2];x+=local[l];y+=local[l+1];xx+=local[l+2];xy+=local[l+3];yy+=local[l+4];
   if(g[a])for(let j=0;j<g[a];j++){const b=c[a*4+j],dx=d[b*12+1]-X,dy=d[b*12+2]-Y;spread(b,x+xx*dx+xy*dy,y+xy*dx+yy*dy,xx,xy,yy)}
   else for(let j=r[a*2];j<r[a*2+1];j++){const i=ids[j],dx=p[i][1]-X,dy=p[i][2]-Y;ax[i]+=x+xx*dx+xy*dy;ay[i]+=y+xy*dx+yy*dy}
  }
  spread(0,0,0,0,0,0)
 }
 return {E,exact,approx}
}
if(typeof module!=="undefined")module.exports={quadrupole};
