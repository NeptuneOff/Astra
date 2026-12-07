"use strict";
function createCoupling(P,H,M,C){
 const {G,AU,DAY}=P, keys=["iron","rock","water","gas"];
 function solve(a,b,n,slots,seed=1){
  if(slots<2||M.init(a).type!=="body"||M.init(b).type!=="body")return null;
  const total=a.m+b.m,R=Math.cbrt(a.r**3+b.r**3),V=Math.sqrt(G*total/R),speed=Math.hypot(b.vx-a.vx,b.vy-a.vy)/V,ratio=Math.min(a.m,b.m)/Math.max(a.m,b.m);
  if(!Number.isFinite(speed)||speed<1.6||speed>12||ratio<.08)return null;
  const h=new H.Hydro({count:80}),parts=[];h.h=.24;h.soft=.08;h.t=0;
  for(const [kind,obj] of [[0,a],[1,b]]){
    const count=Math.max(16,Math.round(80*obj.m/total)),r=obj.r/R,spin=M.init(obj).spin*R/V;
    for(let i=0;i<count;i++){const angle=i*2.399963229728653,rad=r*Math.sqrt((i+.5)/count),x=rad*Math.cos(angle),y=rad*Math.sin(angle);parts.push({x:(obj.x-n.x)/R+x,y:(obj.y-n.y)/R+y,vx:(obj.vx-n.vx)/V-spin*y,vy:(obj.vy-n.vy)/V+spin*x,m:obj.m/total/count,u:.12*obj.m/total/Math.max(r,.01),kind,rho:0,ax:0,ay:0,du:0})}
  }
  h.p=parts;const com=parts.reduce((s,p)=>({x:s.x+p.m*p.x,y:s.y+p.m*p.y,vx:s.vx+p.m*p.vx,vy:s.vy+p.m*p.vy}),{x:0,y:0,vx:0,vy:0});for(const p of parts){p.x-=com.x;p.y-=com.y;p.vx-=com.vx;p.vy-=com.vy}
  const E0=h.energy(),duration=Math.min(1.6,4/speed);let steps=0;while(h.t<duration&&steps<220){h.step(Math.min(.012,duration-h.t));steps++}const error=Math.abs(h.energy()-E0)/Math.max(.1,Math.abs(E0));if(!Number.isFinite(error)||error>.12||h.t<duration*.8||parts.some(p=>![p.x,p.y,p.vx,p.vy,p.u].every(Number.isFinite)))return null;
  const escaped=parts.filter(p=>{const r=Math.hypot(p.x,p.y);return r>1.05&&p.x*p.vx+p.y*p.vy>0&&.5*(p.vx*p.vx+p.vy*p.vy)>1/Math.sqrt(r*r+h.soft*h.soft)});
  const raw=escaped.reduce((s,p)=>s+p.m,0);
  // Return a calibrated proxy: mass fraction and kinetic energy estimated from SPH,
  // not a resolved grouping of fluid parcels into planet-sized objects.
  return {fraction:Math.min(.8,raw),rawFraction:raw,speed:Math.sqrt(escaped.reduce((s,p)=>s+p.m*(p.vx*p.vx+p.vy*p.vy),0)/Math.max(raw,1e-30))*V,error,steps};
 }
 function fragment(a,b,n,slots,seed=1){
  const q=solve(a,b,n,slots,seed);if(!q||q.fraction<.025)return null;
  const count=Math.min(8,2*Math.floor(slots/2)),total=n.m,R=n.r,m=total*q.fraction/count,rem=total-count*m,rr=R*Math.cbrt(m/total),nr=R*Math.cbrt(rem/total),dist=Math.max(2.5*(rr+nr),1.5*rr/Math.sin(Math.PI/count)),L=.4*total*R*R*n.matter.spin,spin=L/(.4*rem*nr*nr),relativeK=.5*a.m*b.m/total*((a.vx-b.vx)**2+(a.vy-b.vy)**2);
  if(!Number.isFinite(spin)||Math.abs(spin)>3*Math.sqrt(G*rem/nr**3))return null;
  const speed=Math.min(q.speed,Math.sqrt(.5*relativeK/(m*count))),out=[];
  for(let i=0;i<count;i++){let t=Math.atan2(b.y-a.y,b.x-a.x)+i*2*Math.PI/count,x=Math.cos(t),y=Math.sin(t),p=JSON.parse(JSON.stringify(n));p.id=n.id+"-sph-"+seed+"-"+i;p.name="Éjecta SPH "+(i+1)+" · "+n.name;p.m=m;p.r=rr;p.x+=dist*x;p.y+=dist*y;p.vx+=speed*x;p.vy+=speed*y;p.color="#a6a0a1";delete p.surface;delete p.special;delete p.ephemeris;delete p.materialEnergy;p.matter.atmosphere*=m/total;p.matter.spin=0;p.climate.luminosity=0;out.push(p)}
  n.m=rem;n.r=nr;n.matter.atmosphere*=rem/total;n.matter.spin=spin;delete n.surface;delete n.ephemeris;delete n.materialEnergy;return {fragments:out,...q}
 }
 return {solve,fragment}
}
if(typeof module!=="undefined")module.exports=createCoupling(require("./physics.js"),require("./hydro.js"),require("./matter.js"),require("./climate.js"));
if(typeof window!=="undefined")window.AstraCoupling=createCoupling(window.AstraPhysics,window.AstraHydro,window.AstraMatter,window.AstraClimate);
