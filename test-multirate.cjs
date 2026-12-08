"use strict";
const assert=require("node:assert/strict"),{performance}=require("node:perf_hooks"),P=require("./physics.js"),F=require("./fluid.js"),S=require("./sph-world.js"),K=require("./sph-kernels.js"),M=require("./sph-multirate.cjs");
function energy(f){const e=f.energyComponents(),g=F.gravity(f.geometry(f.p.length<=256?0:.45).root,f.p,null,null,0).E;return e.total-e.gravity+g}
function conservation(f,initial){
 const p=f.momentum();return {energy:Math.abs(energy(f)-initial.E)/Math.max(1e-100,Math.abs(initial.E)),mass:Math.abs(f.mass()-initial.mass)/initial.mass,momentum:Math.hypot(p.x-initial.p.x,p.y-initial.p.y)/Math.max(1e-100,initial.Pscale),angular:Math.abs(p.L-initial.p.L)/Math.max(1e-100,initial.Lscale)}
}
function error(a,b){
 let pos=0,vel=0,heat=0,rscale=0,vscale=0,uscale=0;for(let i=0;i<a.length;i++){const x=a[i],y=b[i],m=x[0];pos+=m*((x[1]-y[1])**2+(x[2]-y[2])**2);vel+=m*((x[3]-y[3])**2+(x[4]-y[4])**2);heat+=m*(x[5]-y[5])**2;rscale+=m*(x[1]**2+x[2]**2+x[6]**2);vscale+=m*(x[3]**2+x[4]**2+x[8]);uscale+=m*(x[5]**2+x[8]**2)}
 return {position:Math.sqrt(pos/rscale),velocity:Math.sqrt(vel/vscale),thermal:Math.sqrt(heat/uscale)}
}
function simulate(state,seconds,ratio=0){
 const f=new F.Fluid().setGravityMode("wasm").setHydroMode("wasm");f.restore(state);
 const initial={E:energy(f),mass:f.mass(),p:f.momentum(),Pscale:f.p.reduce((s,p)=>s+p[0]*Math.hypot(p[3],p[4]),0),Lscale:f.p.reduce((s,p)=>s+p[0]*Math.abs(p[1]*p[4]-p[2]*p[3]),0)};
 const split=ratio?M.createMultirate(f,F,P,K,{ratio}):null,target=seconds/P.DAY;let days=0,steps=0,start=performance.now();
 while(target-days>1e-12){const dt=split?split.step(Math.min(1e-4,target-days)):f.step(Math.min(1e-4,target-days));assert(dt>0&&Number.isFinite(dt));days+=dt;if(++steps>100000||performance.now()-start>180000)throw Error("Multirate validation budget exceeded")}
 const ms=performance.now()-start,c=conservation(f,initial);assert(f.p.every(q=>q.every(Number.isFinite)));assert(c.mass<1e-12&&c.momentum<1e-9&&c.angular<1e-9);
 return {p:f.p,ms,steps,seconds:days*P.DAY,c,...(split?.metrics()||{})}
}
for(const scene of ["fluidimpact","fluidmoon","fluidtide"])for(const n of [257,1024]){
 const state=S.scene(scene,n,{seed:7,variation:.35}).snapshot(),base=simulate(state,120);
 for(const ratio of [1,2,4]){
  const trial=simulate(state,120,ratio),e=error(base.p,trial.p),{p,...q}=trial,{p:bp,...r}=base;
  // Report suitability independently from execution/conservation checks.
  // Never claim an optimization if physical error or speed fails its gate.
  const suitable=e.position<1e-5&&e.velocity<1e-4&&e.thermal<1e-4&&trial.c.energy<=Math.max(1e-4,base.c.energy*1.1)&&trial.ms<base.ms*.9;
  console.log(JSON.stringify({scene,n,ratio,reference:r,trial:q,error:e,speedup:base.ms/trial.ms,suitable}));
 }
}
