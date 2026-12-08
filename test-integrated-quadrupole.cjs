"use strict";
const assert=require("node:assert/strict"),{performance}=require("node:perf_hooks"),P=require("./physics.js"),Prod=require("./fluid.js"),S=require("./sph-world.js");
const js=S.createExperimentalQuadrupoleWorld(),wasm=S.createExperimentalQuadrupoleWorld({compiled:true}),Q=require("./sph-quadrupole.cjs");
assert.equal(Prod.gravityModel,"monopole");assert.equal(js.fluid.gravityModel,"quadrupole-experimental");
let cases=0;
for(const scene of ["fluidimpact","fluidmoon","fluidtide","fluidsulfide","fluidcollapse"])for(const n of [128,257,1024]){
 const a=js.world.scene(scene,n,{seed:7,variation:.35}).setGravityMode("js").setHydroMode("js"),b=wasm.world.scene(scene,n,{seed:7,variation:.35}).setGravityMode("wasm").setHydroMode("wasm");
 assert.deepEqual(a.snapshot(),b.snapshot());
 for(let j=0;j<5;j++){
  const theta=n<=256?0:.45,c=a.geometry(theta),ax=new Float64Array(n),ay=new Float64Array(n),r=theta?Q.quadrupole(c.root,a.p,P.G,theta,ax,ay):Prod.gravity(c.root,a.p,ax,ay,theta,c.columns),g=c.grav.get(theta);
  assert.deepEqual(r,g.stats);assert.deepEqual(ax,g.ax);assert.deepEqual(ay,g.ay);
  assert.equal(a.step(1e-4),b.step(1e-4));assert.deepEqual(a.snapshot(),b.snapshot());assert.deepEqual(a.energyComponents(),b.energyComponents());assert.deepEqual(a.clusters(true,true),b.clusters(true,true));
  if(n>256)assert.equal(b.gravityBackend,"quadrupole-wasm");
  cases++;
 }
}
const a=new js.world.World().reset("fluidsulfide",257,{seed:7,variation:.35}),b=new wasm.world.World();b.restore(a.snapshot());a.fluid.setGravityMode("js").setHydroMode("js");b.fluid.setGravityMode("wasm").setHydroMode("wasm");
for(let j=0;j<4;j++){a.advance(30,32,()=>0);b.advance(30,32,()=>0);assert.deepEqual(a.snapshot(),b.snapshot())}
const fallback=S.createExperimentalQuadrupoleWorld({compiled:true,binaryPath:"./missing-quadrupole.wasm"}),q=fallback.world.scene("fluidmoon",257,{seed:7,variation:.35}).setGravityMode("wasm"),r=js.world.scene("fluidmoon",257,{seed:7,variation:.35}).setGravityMode("js");
assert.deepEqual(q.snapshot(),r.snapshot());assert.equal(q.step(1e-4),r.step(1e-4));assert.deepEqual(q.snapshot(),r.snapshot());assert.equal(q.gravityBackend,"quadrupole-js");
console.log(JSON.stringify({exactIntegratedComparisons:cases,chemistry:true,fallbackSameModel:true,defaultModel:Prod.gravityModel}));
// Full detached orbit from the original regression fixture; actual factory
// and KDK, no monkeypatching of force callbacks or thermodynamic state.
const n=512,n1=Math.round(n*.6),R=4e-5,m=3e-6,d=8*R,rng=S.rng(4821),legacy=new Prod.Fluid();
legacy.add({m,r:R,x:0,y:0,vx:0,vy:0},n1,.32,null,true,rng,.35);legacy.add({m:m*.03,r:R*.31,x:d,y:0,vx:0,vy:0},n-n1,.25,null,true,rng,.35);
const orbit=S.circular(legacy.p.slice(0,n1),legacy.p.slice(n1));for(let i=n1;i<n;i++)legacy.p[i][4]=orbit.speed;
const f=new wasm.fluid.Fluid().setGravityMode("wasm").setHydroMode("wasm");f.restore(legacy.snapshot());
function directEnergy(){const e=f.energyComponents(),g=Prod.gravity(f.geometry(.45).root,f.p,null,null,0).E;return e.total-e.gravity+g}
const E0=f.energy(),D0=directEnergy(),m0=f.mass(),p0=f.momentum(),ps=f.p.reduce((s,p)=>s+p[0]*Math.hypot(p[3],p[4]),0),ls=f.p.reduce((s,p)=>s+p[0]*Math.abs(p[1]*p[4]-p[2]*p[3]),0),T=2*Math.PI*d/orbit.speed;
function center(lo,hi){let m=0,x=0,y=0;for(let i=lo;i<hi;i++){const q=f.p[i];m+=q[0];x+=q[0]*q[1];y+=q[0]*q[2]}return [x/m,y/m]}
let t=0,steps=0,maxDirect=0,maxModel=0,maxP=0,maxL=0,minR=Infinity,maxR=0,phase=0,lastPhase=0,start=performance.now();
function sample(){const p=f.momentum();maxDirect=Math.max(maxDirect,Math.abs(directEnergy()-D0)/Math.abs(D0));maxModel=Math.max(maxModel,Math.abs(f.energy()-E0)/Math.abs(D0));maxP=Math.max(maxP,Math.hypot(p.x-p0.x,p.y-p0.y)/Math.max(1e-100,ps));maxL=Math.max(maxL,Math.abs(p.L-p0.L)/Math.max(1e-100,ls))}
while(T-t>1e-12){const dt=f.step(Math.min(T-t,T/500));assert(dt>0&&Number.isFinite(dt));assert.equal(f.gravityBackend,"quadrupole-wasm");t+=dt;steps++;const a=center(0,n1),b=center(n1,n),x=b[0]-a[0],y=b[1]-a[1],rad=Math.hypot(x,y)/d,ang=Math.atan2(y,x),delta=ang-lastPhase;phase+=Math.atan2(Math.sin(delta),Math.cos(delta));lastPhase=ang;minR=Math.min(minR,rad);maxR=Math.max(maxR,rad);if(steps%50===0)sample();assert(steps<100000&&performance.now()-start<420000,"orbital validation budget")}
sample();const result={particles:n,steps,orbits:t/T,observedOrbits:phase/(2*Math.PI),minRadiusRatio:minR,maxRadiusRatio:maxR,maxDirectEnergyDrift:maxDirect,maxModelEnergyDrift:maxModel,maxMomentumDrift:maxP,maxAngularDrift:maxL,massDrift:Math.abs(f.mass()-m0)/m0,bound:f.clusters().filter(g=>g.bound).length,backend:f.gravityBackend,wallSeconds:(performance.now()-start)/1000};
console.log(JSON.stringify(result));assert(maxDirect<1e-4&&maxModel<1e-4&&maxP<1e-10&&maxL<1e-10&&result.massDrift<1e-12&&result.bound===2&&minR>.98&&maxR<1.02&&Math.abs(result.observedOrbits-1)<.1,"integrated orbit gate");
