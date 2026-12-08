"use strict";
// Experimental global gravity/hydro operator split; never wired to live game.
// Symmetric outer gravity kicks, adaptive inner SPH KDK steps. No particles
// are removed and every force uses the existing pair law. This is not exact
// parity with unsplit KDK: velocity-dependent viscosity and tree transitions
// can change the numerical trajectory, so acceptance requires convergence.
function createMultirate(f,F,P,K,{ratio=2,compiled=true}={}){
 if(![1,2,4].includes(ratio)||!f.p.length)throw Error("Invalid multirate configuration");
 const p=f.p,n=p.length,theta=n<=256?0:.45;
 let field=null,epoch=null,gravityCalls=0,innerSteps=0,outerSteps=0;
 const kernel=compiled&&n>=512?K.createGravity():null;
 // Isolate hydrodynamic forces; geometry/density and CFL signal unchanged.
 f.cache=null;f.verlet=null;f.evaluateGravity=()=>({E:0,exact:0,approx:0});
 function gravity(){
  const c=f.geometry(theta);if(c===epoch&&field)return field;
  const ax=new Float64Array(n),ay=new Float64Array(n);
  const stats=kernel?kernel.run(c.root,c.columns,ax,ay,P.G,theta,false):F.gravity(c.root,p,ax,ay,theta,c.columns);
  epoch=c;field={ax,ay,stats};gravityCalls++;return field
 }
 function kickGravity(g,dt){for(let i=0;i<n;i++){p[i][3]+=g.ax[i]*dt;p[i][4]+=g.ay[i]*dt}}
 function capForces(g,hydro,max){
  let h=max;for(let i=0;i<n;i++){
   // Triangle inequality: do not make the acceleration limit looser by
   // temporarily separating hydro and gravity, even when they cancel.
   const a=Math.hypot(g.ax[i],g.ay[i])+Math.hypot(hydro.ax[i],hydro.ay[i]);
   h=Math.min(h,.12*Math.sqrt(p[i][6]/Math.max(a,1e-30)))
  }return h
 }
 function outerLimit(g,max){
  let mass=0,vx=0,vy=0;for(const q of p){mass+=q[0];vx+=q[0]*q[3];vy+=q[0]*q[4]}vx/=mass;vy/=mass;
  let h=max;for(let i=0;i<n;i++){const q=p[i],a=Math.hypot(g.ax[i],g.ay[i]),v=Math.hypot(q[3]-vx,q[4]-vy);h=Math.min(h,.12*Math.sqrt(q[6]/Math.max(1e-30,a)),.12*q[6]/Math.max(1e-30,v))}
  return h
 }
 function step(max){
  if(f.p!==p||p.length!==n)throw Error("Multirate topology changed");
  const a=gravity(),dt0=f.limit([],max,true,true),initial=f.preparedForces;
  f.preparedForces=null;const H=outerLimit(a,Math.min(max,ratio*capForces(a,initial,dt0)));
  if(!(H>1e-12&&Number.isFinite(H)))throw Error("Invalid outer timestep");
  kickGravity(a,H/2);let advanced=0,steps=0;
  while(H-advanced>1e-12){
   const h=f.limit([],H-advanced,true,true),g=f.preparedForces;f.preparedForces=null;
   const dt=capForces(a,g,h);
   if(!(dt>1e-12&&Number.isFinite(dt))||++steps>128)throw Error("Invalid inner timestep");
   f.kick([],dt/2,null,g);f.drift(dt);f.kick([],dt/2,null,null,true);advanced+=dt;innerSteps++
  }
  kickGravity(gravity(),H/2);outerSteps++;return advanced
 }
 function metrics(){return {gravityCalls,innerSteps,outerSteps}}
 return {step,metrics}
}
module.exports={createMultirate};
