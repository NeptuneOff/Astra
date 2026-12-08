"use strict";
// Node-only capacity experiment. Production and browser limits remain 65536.
// All physical parameters and pair support are unchanged. Compiled gravity
// now uses 64-bit counters, including at the experimental population cap.
const assert=require("node:assert/strict"),{performance}=require("node:perf_hooks"),P=require("./physics.js"),Prod=require("./fluid.js"),World=require("./sph-world.js"),Enc=require("./encounter.js");
const args=Object.fromEntries(process.argv.slice(2).map(s=>{const m=/^--([a-z-]+)=(.+)$/.exec(s);if(!m)throw Error("Invalid argument "+s);return [m[1],m[2]]}));
const n=Number(args.count??131072),scene=args.scene??"fluidmoon",seconds=Number(args.seconds??2),maxWall=Number(args["max-wall"]??900);
if(![65536,98304,131072].includes(n)||!["fluidimpact","fluidmoon","fluidtide"].includes(scene)||!Number.isFinite(seconds)||seconds<=0||seconds>30||!Number.isFinite(maxWall)||maxWall<1)throw Error("Invalid experiment");
assert.equal(Prod.MAX,65536);assert.throws(()=>Enc.setup({count:65537}));assert.throws(()=>World.scene(scene,65537));assert.throws(()=>Prod.unpack(new Float64Array(65537*10)));
const {fluid:F,world:S}=World.createExperimentalWorld();assert.equal(F.MAX,131072);assert.throws(()=>S.scene(scene,131073));
const start=performance.now(),f=S.scene(scene,n,{seed:7,variation:.35}).setGravityMode("js").setHydroMode("js");
assert.equal(f.p.length,n);const initMs=performance.now()-start,packed=f.pack(),snap=F.unpack(packed);assert.deepEqual(F.validate(snap),snap);
if(n>65536)assert.throws(()=>Prod.unpack(packed));
const g=new F.Fluid().setGravityMode("wasm").setHydroMode("wasm");g.restore(snap);
const initial=f.energyComponents(),mom=f.momentum(),mass=f.mass(),Pscale=f.p.reduce((s,p)=>s+p[0]*Math.hypot(p[3],p[4]),0),Lscale=f.p.reduce((s,p)=>s+p[0]*Math.abs(p[1]*p[4]-p[2]*p[3]),0);
let days=0,steps=0,jsMs=0,trialMs=0,peakRss=process.memoryUsage().rss,peakHeap=process.memoryUsage().heapUsed,stop="completed";
const target=seconds/P.DAY,counts={};
function exact(a,b){return a.length===b.length&&a.every((q,i)=>q.every((v,j)=>Number.isFinite(v)&&Object.is(v,b[i][j])))}
function profile(p){let m=0,x=0,y=0;for(const q of p){m+=q[0];x+=q[0]*q[1];y+=q[0]*q[2]}x/=m;y/=m;const bins=new Array(16).fill(0),scale=6371000/P.AU;let radius2=0,thermal=0;for(const q of p){const r=Math.hypot(q[1]-x,q[2]-y)/scale;radius2+=q[0]*r*r;thermal+=q[0]*q[5];bins[Math.min(15,Math.floor(r*2))]+=q[0]/m}return {radiusRmsEarthRadii:Math.sqrt(radius2/m),specificThermal:thermal/m,radialMassFractions:bins}}
const beforeProfile=profile(f.p);
while(target-days>1e-12){
 if((performance.now()-start)/1000>maxWall){stop="wall-limit";break}
 const h=Math.min(1e-4,target-days);let t=performance.now(),a=f.step(h);jsMs+=performance.now()-t;t=performance.now();const b=g.step(h);trialMs+=performance.now()-t;
 if(!(a>0&&Number.isFinite(a))||!Object.is(a,b)||!exact(f.p,g.p)){stop="numerical-divergence";break}
 assert.equal(g.gravityBackend,"wasm","Compiled gravity must execute at expanded capacity");
 const key=g.gravityBackend+"/"+g.hydroBackend;counts[key]=(counts[key]??0)+1;days+=a;steps++;
 const mem=process.memoryUsage();peakRss=Math.max(peakRss,mem.rss);peakHeap=Math.max(peakHeap,mem.heapUsed);
}
const e=f.energyComponents(),p=f.momentum(),energyDrift=Math.abs(e.total-initial.total)/Math.max(1e-100,Math.abs(initial.total)),massError=Math.abs(f.mass()-mass)/mass,momentumError=Math.hypot(p.x-mom.x,p.y-mom.y)/Math.max(1e-100,Pscale),angularError=Math.abs(p.L-mom.L)/Math.max(1e-100,Lscale);
console.log(JSON.stringify({scene,particles:n,initializationMs:initMs,steps,simulatedSeconds:days*P.DAY,stop,exactEveryStep:stop!=="numerical-divergence",energyDrift,massError,momentumError,angularError,jsMs,trialMs,backendCounts:counts,processPeakRssBytes:peakRss,processPeakHeapBytes:peakHeap,beforeProfile,afterProfile:profile(f.p),productionLimit:Prod.MAX,experimentalLimit:F.MAX,scope:"short capacity and conservation experiment; radial profiles support future convergence study, not proof of convergence"}));
assert.equal(stop,"completed");assert(steps>0&&target-days<=1e-12);assert(energyDrift<1e-4&&massError<1e-12&&momentumError<1e-10&&angularError<1e-10,"Conservation gate failed");
