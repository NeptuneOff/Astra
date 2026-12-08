"use strict";
const assert=require("node:assert/strict"),{performance}=require("node:perf_hooks"),P=require("./physics.js"),Prod=require("./fluid.js"),S=require("./sph-world.js");
const args=Object.fromEntries(process.argv.slice(2).map(s=>{const m=/^--([a-z-]+)=(.+)$/.exec(s);if(!m)throw Error("Expected --key=value");return [m[1],m[2]]}));
for(const k of Object.keys(args))if(!["count","seed","orbits","max-wall-seconds","model"].includes(k))throw Error("Unknown option "+k);
const n=Number(args.count??512),seed=Number(args.seed??4821),orbits=Number(args.orbits??1),maxWall=Number(args["max-wall-seconds"]??600),model=args.model??"quadrupole";
if(![256,512,1024,2048].includes(n)||!Number.isSafeInteger(seed)||seed<0||seed>4294967295||!Number.isFinite(orbits)||orbits<=0||orbits>10||!Number.isFinite(maxWall)||maxWall<1||!["monopole","quadrupole"].includes(model))throw Error("Invalid orbit parameters");
const wasm=model==="quadrupole"?S.createExperimentalQuadrupoleWorld({compiled:true}):{fluid:Prod,world:S};
// Full detached orbit from the original regression fixture; actual factory
// and KDK, no monkeypatching of force callbacks or thermodynamic state.
const n1=Math.round(n*.6),R=4e-5,m=3e-6,d=8*R,rng=S.rng(seed),legacy=new Prod.Fluid();
legacy.add({m,r:R,x:0,y:0,vx:0,vy:0},n1,.32,null,true,rng,.35);legacy.add({m:m*.03,r:R*.31,x:d,y:0,vx:0,vy:0},n-n1,.25,null,true,rng,.35);
const orbit=S.circular(legacy.p.slice(0,n1),legacy.p.slice(n1));for(let i=n1;i<n;i++)legacy.p[i][4]=orbit.speed;
const f=new wasm.fluid.Fluid().setGravityMode("wasm").setHydroMode("wasm");f.restore(legacy.snapshot());
function directEnergy(){const e=f.energyComponents(),g=Prod.gravity(f.geometry(.45).root,f.p,null,null,0).E;return e.total-e.gravity+g}
const E0=f.energy(),D0=directEnergy(),m0=f.mass(),p0=f.momentum(),ps=f.p.reduce((s,p)=>s+p[0]*Math.hypot(p[3],p[4]),0),ls=f.p.reduce((s,p)=>s+p[0]*Math.abs(p[1]*p[4]-p[2]*p[3]),0),T=2*Math.PI*d/orbit.speed;
function center(lo,hi){let m=0,x=0,y=0;for(let i=lo;i<hi;i++){const q=f.p[i];m+=q[0];x+=q[0]*q[1];y+=q[0]*q[2]}return [x/m,y/m]}
let t=0,steps=0,maxDirect=0,maxModel=0,maxP=0,maxL=0,minR=1,maxR=1,phase=0,lastPhase=0,start=performance.now(),stop="completed",target=T*orbits;
function sample(){const p=f.momentum();maxDirect=Math.max(maxDirect,Math.abs(directEnergy()-D0)/Math.abs(D0));maxModel=Math.max(maxModel,Math.abs(f.energy()-E0)/Math.abs(D0));maxP=Math.max(maxP,Math.hypot(p.x-p0.x,p.y-p0.y)/Math.max(1e-100,ps));maxL=Math.max(maxL,Math.abs(p.L-p0.L)/Math.max(1e-100,ls))}
while(target-t>1e-12){if(steps>=1000000||performance.now()-start>maxWall*1000){stop="budget-limit";break}const dt=f.step(Math.min(target-t,T/500));assert(dt>0&&Number.isFinite(dt));if(model==="quadrupole"&&n>256)assert.equal(f.gravityBackend,"quadrupole-wasm");t+=dt;steps++;const a=center(0,n1),b=center(n1,n),x=b[0]-a[0],y=b[1]-a[1],rad=Math.hypot(x,y)/d,ang=Math.atan2(y,x),delta=ang-lastPhase;phase+=Math.atan2(Math.sin(delta),Math.cos(delta));lastPhase=ang;minR=Math.min(minR,rad);maxR=Math.max(maxR,rad);if(steps%50===0)sample();if(!Number.isFinite(rad)||!Number.isFinite(phase))throw Error("Nonfinite orbit")}
sample();const result={model,seed,particles:n,steps,targetOrbits:orbits,stop,orbits:t/T,observedOrbits:phase/(2*Math.PI),minRadiusRatio:minR,maxRadiusRatio:maxR,maxDirectEnergyDrift:maxDirect,maxModelEnergyDrift:maxModel,maxMomentumDrift:maxP,maxAngularDrift:maxL,massDrift:Math.abs(f.mass()-m0)/m0,bound:f.clusters().filter(g=>g.bound).length,backend:f.gravityBackend,wallSeconds:(performance.now()-start)/1000};
const complete=stop==="completed"&&Math.abs(t-target)<=1e-12,stable=complete&&maxDirect<1e-4&&maxModel<1e-4&&maxP<1e-10&&maxL<1e-10&&result.massDrift<1e-12&&result.bound===2&&minR>.98&&maxR<1.02&&Math.abs(result.observedOrbits-orbits)<.1*orbits;
console.log(JSON.stringify({...result,complete,stable}));assert(stable,"Strict long-orbit acceptance gate failed");
