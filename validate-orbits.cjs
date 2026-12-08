"use strict";
// Compare complete detached SPH orbits against the original CPU reference.
// This is an orbital regression, not a proof of satellite formation.
const {execFileSync}=require("node:child_process"),Module=require("node:module"),path=require("node:path"),{performance}=require("node:perf_hooks");
const P=require("./physics.js"),F=require("./fluid.js"),S=require("./sph-world.js");
function loadBaseline(ref){const src=execFileSync("git",["show",ref+":fluid.js"],{encoding:"utf8"}),m=new Module(path.resolve("fluid-orbit-baseline.js"),module);m.filename=path.resolve("fluid-orbit-baseline.js");m.paths=module.paths;m._compile(src,m.filename);return m.exports}
const args=Object.fromEntries(process.argv.slice(2).map(s=>{const m=/^--([a-z-]+)=(.+)$/.exec(s);if(!m)throw Error("Expected --key=value: "+s);return [m[1],m[2]]}));
for(const k of Object.keys(args))if(!["baseline","cases","max-steps","max-wall-seconds","gravity","hydro"].includes(k))throw Error("Unknown argument "+k);
const ref=args.baseline||"d2d272e8d89a2c2184dc4ceb62533e72d76889f8",Old=loadBaseline(ref);
const cases=(args.cases||"64:10,160:3,512:1").split(",").map(s=>s.split(":").map(Number)),maxSteps=Number(args["max-steps"]||100000),maxWall=Number(args["max-wall-seconds"]||420),gravity=args.gravity||"auto",hydro=args.hydro||"auto";
if(!cases.length||cases.some(([n,k],i)=>!Number.isInteger(n)||n<64||n>F.MAX||!Number.isFinite(k)||k<=0||k>20)||!Number.isInteger(maxSteps)||maxSteps<1||!Number.isFinite(maxWall)||maxWall<1||!["auto","js","wasm"].includes(gravity)||!["auto","js","wasm","scalar"].includes(hydro))throw Error("Invalid orbit validation parameters");
function center(p,start,end){let m=0,x=0,y=0;for(let i=start;i<end;i++){const a=p[i];m+=a[0];x+=a[0]*a[1];y+=a[0]*a[2]}return [x/m,y/m]}
function relative(p,n1){const a=center(p,0,n1),b=center(p,n1,p.length);return [b[0]-a[0],b[1]-a[1]]}
function exact(a,b){return a.length===b.length&&a.every((q,i)=>q.every((v,j)=>Number.isFinite(v)&&Object.is(v,b[i][j])))}
function observe(f,n1,d){const [x,y]=relative(f.p,n1);return {radius:Math.hypot(x,y)/d,phase:Math.atan2(y,x)}}
function fixture(n){const f=new F.Fluid(),R=4e-5,m=3e-6,d=(n===64?6:8)*R,n1=n===64?32:Math.round(n*.6),rng=S.rng(4821),variation=n===64?0:.35;
 f.add({m,r:R,x:0,y:0,vx:0,vy:0},n1,.32,null,true,rng,variation);
 f.add({m:m*.03,r:R*.31,x:d,y:0,vx:0,vy:0},n-n1,.25,null,true,rng,variation);
 const q=S.circular(f.p.slice(0,n1),f.p.slice(n1));for(let i=n1;i<n;i++)f.p[i][4]=q.speed;
 return {snapshot:f.snapshot(),n1,d,T:2*Math.PI*d/q.speed}
}
function run(n,orbits){
 const {snapshot,n1,d,T}=fixture(n),a=new Old.Fluid(),b=new F.Fluid().setGravityMode(gravity).setHydroMode(hydro);a.restore(snapshot);b.restore(snapshot);
 const initialE=a.energy(),initialMom=a.momentum(),initialMass=a.mass(),Pscale=a.p.reduce((s,p)=>s+p[0]*Math.hypot(p[3],p[4]),0),Lscale=Math.abs(initialMom.L),target=orbits*T,start=performance.now();
 let days=0,steps=0,oldMs=0,newMs=0,min=Infinity,max=0,phase=0,last=observe(b,n1,d).phase,maxEnergy=0,maxAngular=0,maxP=0,maxMass=0,stop="completed",parity=true;
 function sample(){const e=b.energy(),p=b.momentum();maxEnergy=Math.max(maxEnergy,Math.abs(e-initialE)/Math.max(1e-100,Math.abs(initialE)));maxAngular=Math.max(maxAngular,Math.abs(p.L-initialMom.L)/Math.max(1e-100,Lscale));maxP=Math.max(maxP,Math.hypot(p.x-initialMom.x,p.y-initialMom.y)/Math.max(1e-100,Pscale));maxMass=Math.max(maxMass,Math.abs(b.mass()-initialMass)/initialMass)}
 function advance(f,h){if(f.step)return f.step(h);const dt=f.limit([],h);f.kick([],dt/2);f.drift(dt);f.kick([],dt/2);return dt}
 const first=observe(b,n1,d);min=max=first.radius;sample();
 while(target-days>1e-12){
  if(steps>=maxSteps){stop="step-limit";break}if(performance.now()-start>maxWall*1000){stop="wall-limit";break}
  const h=Math.min(target-days,T/500);
  let t=performance.now(),x=advance(a,h);oldMs+=performance.now()-t;t=performance.now();const y=advance(b,h);newMs+=performance.now()-t;
  if(!(x>0&&Number.isFinite(x))||!Object.is(x,y)||!exact(a.p,b.p)){stop="numerical-divergence";parity=false;break}
  days+=x;steps++;const q=observe(b,n1,d),diff=q.phase-last;phase+=Math.atan2(Math.sin(diff),Math.cos(diff));last=q.phase;min=Math.min(min,q.radius);max=Math.max(max,q.radius);if(steps%50===0)sample()
 }
 sample();
 const bound=b.clusters().filter(g=>g.bound).length,observedOrbits=phase/(2*Math.PI),complete=stop==="completed"&&Math.abs(days-target)<=1e-12;
 const stable=complete&&bound===2&&min>.98&&max<1.02&&maxEnergy<1e-4&&maxAngular<1e-10&&Math.abs(observedOrbits-orbits)<.1*orbits;
 const r={particles:n,targetOrbits:orbits,nominalPeriodSeconds:T*P.DAY,simulatedSeconds:days*P.DAY,elapsedNominalOrbits:days/T,observedOrbits,steps,stop,complete,exactEveryStep:parity,minRadiusRatio:min,maxRadiusRatio:max,maxSampledEnergyDrift:maxEnergy,maxSampledAngularDrift:maxAngular,maxSampledMomentumDrift:maxP,maxSampledMassDrift:maxMass,boundAggregates:bound,stable,referenceStepMs:oldMs,optimizedStepMs:newMs,throughputSpeedup:complete&&newMs>0?oldMs/newMs:null,hydroBackend:b.hydroBackend,gravityBackend:b.gravityBackend};
 console.log(JSON.stringify(r));return r
}
console.log(JSON.stringify({reference:ref,cases,maxSteps,maxWall,gravity,hydro,scope:"Detached extended SPH bodies, unchanged integrator; per-step exact comparison and sampled conservation. Not an impact-generated satellite.",timing:"step-only, interleaved reference and current; correctness checks excluded"}));
let failures=0;for(const [n,k] of cases){const r=run(n,k);if(!r.complete||!r.exactEveryStep||!r.stable)failures++}if(failures){console.error("Orbital validation failed for "+failures+" case(s); inspect physical stability and completeness separately from numerical parity.");process.exitCode=1}
