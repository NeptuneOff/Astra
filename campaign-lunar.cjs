"use strict";
// Reproducible CPU-only impact campaign. No refinement, no artificial orbit corrections.
// Usage: node campaign-lunar.cjs --suite=reference --sizes=128 --seeds=0 --hours=1 --max-steps=2000 --out=results/smoke
// Full grid: --suite=sweep --sizes=2048 --seeds=0,1,2 --hours=120 --variation=.1
const fs=require("node:fs"),path=require("node:path"),{performance}=require("node:perf_hooks");
const P=require("./physics.js"),Prod=require("./fluid.js"),World=require("./sph-world.js"),E=require("./encounter.js"),D=require("./lunar-diagnostics.cjs");
const args=Object.fromEntries(process.argv.slice(2).map(s=>{const m=/^--([a-z-]+)=(.+)$/.exec(s);if(!m)throw Error("Expected --key=value: "+s);return [m[1],m[2]]}));
const model=args.model??"monopole";if(!["monopole","quadrupole"].includes(model))throw Error("Invalid gravity model");
const experiment=model==="quadrupole"?World.createExperimentalQuadrupoleWorld({compiled:true,binaryPath:args.binary}):{fluid:Prod,world:World};const F=experiment.fluid,S=experiment.world;
const known=new Set(["model","binary","case","require-complete","suite","sizes","seeds","hours","checkpoint-min","max-steps","max-wall-seconds","variation","out","angles","speeds"]);
for(const k of Object.keys(args))if(!known.has(k))throw Error("Unknown option: "+k);
function list(name,def){const a=(args[name]||def).split(",").map(Number);if(!a.length||a.some(x=>!Number.isFinite(x)))throw Error("Invalid "+name);return a}
function number(name,def,min,max,integer=false){const n=Number(args[name]??def);if(!Number.isFinite(n)||n<min||n>max||(integer&&!Number.isInteger(n)))throw Error("Invalid "+name);return n}
const suite=args.suite||"reference",sizes=list("sizes","1024"),seeds=list("seeds","0"),hours=number("hours",48,.001,10000),cadence=number("checkpoint-min",15,.01,1440)*60/P.DAY,maxSteps=number("max-steps",1000000,1,100000000,true),maxWall=number("max-wall-seconds",3600,1,86400),variation=number("variation",suite==="reference"?0:.1,0,1),prefix=args.out||"results/lunar-"+Date.now();
if(!["reference","sweep"].includes(suite)||sizes.some(n=>!Number.isInteger(n)||n<128||n>F.MAX)||seeds.some(n=>!Number.isSafeInteger(n)||n<0||n>4294967295))throw Error("Invalid suite/sizes/seeds");
const angles=list("angles","35,40,45,50,55"),speeds=list("speeds","1,1.05,1.1");
const reference=[{name:"legacy",mass:1,ratio:.136,speed:10,offset:.42},{name:"A",mass:1,ratio:.136,speed:9.5,offset:.75},{name:"B",mass:1,ratio:.105,speed:9.6,offset:.75},{name:"canonical",mass:1/1.136,ratio:.136,contactAngle:45,escapeRatio:1.05}];
const allCases=suite==="reference"?reference:angles.flatMap(contactAngle=>speeds.map(escapeRatio=>({name:"angle"+contactAngle+"-v"+escapeRatio,mass:1/1.136,ratio:.136,contactAngle,escapeRatio})));
const cases=args.case?allCases.filter(c=>c.name===args.case):allCases;if(!cases.length)throw Error("Unknown case");
let incomplete=0;
fs.mkdirSync(path.dirname(prefix),{recursive:true});
const json=prefix+".jsonl",csv=prefix+".csv";
for(const f of [json,csv])if(fs.existsSync(f))throw Error("Output already exists: "+f);
const columns=["case","seed","variation","resolution","backend","phase","tSeconds","steps","dtMinSeconds","dtMaxSeconds","physicalSecondsPerWallSecond","mass","px","py","L","relativeLDrift","normalizedPDrift","relativeEnergyDrift","energy","kinetic","gravity","compression","thermal","planet","disk","escaped","unclassified","outsideRoche","outsideContact","circularizable","Lplanet","Ldisk","Lescaped","candidateCount","safeCandidateCount","maxEstimatedOrbits","maxSampledPhaseOrbits"];
fs.writeFileSync(csv,columns.join(",")+"\n");
function emit(o){fs.appendFileSync(json,JSON.stringify(o)+"\n")}
function row(o){fs.appendFileSync(csv,columns.map(k=>o[k]??"").join(",")+"\n")}
function supportContact(f,n1){let touched=false;const p=f.p;F.pairs(F.tree(p),p,(i,j,dx,dy,r,h)=>{if((i<n1)!==(j<n1)&&r<2*h)touched=true});return touched}
function provenance(p,ids,n1){let target=0,impactor=0;for(const i of ids){if(i<n1)target+=p[i][0];else impactor+=p[i][0]}return {target,impactor}}
function main(c,n,seed){const options={...c,count:n,seed,variation},q=E.setup(options),w=new S.World().reset("fluidcustom",n,options),f=w.fluid,Rc=q.a.r+q.b.r,initial=f.energyComponents(),mom=f.momentum(),mass=f.mass(),Pscale=f.p.reduce((s,p)=>s+p[0]*Math.hypot(p[3],p[4]),0),Lscale=f.p.reduce((s,p)=>s+Math.abs(p[0]*(p[1]*p[4]-p[2]*p[3])),0),Escale=Math.max(1e-100,Math.abs(initial.total)),start=performance.now(),end=hours/24;let steps=0,next=0,previousContact=null,support=null,nominal=null,history=[],previousHost=null,nextId=1,dtMin=Infinity,dtMax=0,lastCheckpoint=-1,stop="completed",last=null;
const meta={case:c.name,seed,variation,resolution:n,backend:"cpu-float64-"+model,options,predicted:q.predicted,initialMass:mass,initialEnergy:initial,initialMomentum:mom,units:{length:"AU",mass:"solar mass",time:"day",energy:"solar mass AU²/day²",angularMomentum:"solar mass AU²/day"},tracking:"particle indices stable because refinement disabled; period estimates and sampled signed phase are distinct; host changes, unsafe snapshots and aliased gaps reset phase",roche:"indicative 3D fluid approximation; planar effective model"};
emit({type:"start",...meta});
function observeContact(){if(support&&nominal)return;const state=D.contactState(f.p,q.n1,Rc,P.G,P.AU,P.DAY);if(!state)return;const record={...state,tSeconds:w.t*P.DAY,step:steps};if(!support&&supportContact(f,q.n1)){support=record;emit({type:"first-kernel-overlap",case:c.name,seed,resolution:n,...record,initialOverlap:steps===0})}
if(!nominal&&state.r<=Rc&&state.radial<0){nominal=record;emit({type:"nominal-contact",case:c.name,seed,resolution:n,previous:previousContact,current:record})}previousContact=record}
function checkpoint(){const e=f.energyComponents(),m=f.momentum(),a=D.diagnostics(f,F,P),phase=nominal?"post-nominal-contact":support?"kernel-overlap":"pre-contact";const candidates=a.candidates.filter(x=>x.status==="self-bound"&&x.members.length>=4);if(nominal&&a.hostMembers){if(previousHost&&D.overlap(previousHost,a.hostMembers,f.p)<.5)history=[];const t=D.tracks(history,candidates,f.p,w.t,nextId);history=t.tracks;nextId=t.nextId;previousHost=a.hostMembers}else{history=[];previousHost=null};
const safe=history.filter(x=>x.safe),wall=Math.max(.001,(performance.now()-start)/1000);
const r={case:c.name,seed,variation,resolution:n,backend:"cpu-float64-"+model,phase,tSeconds:w.t*P.DAY,steps,dtMinSeconds:Number.isFinite(dtMin)?dtMin*P.DAY:null,dtMaxSeconds:dtMax*P.DAY,physicalSecondsPerWallSecond:w.t*P.DAY/wall,mass:f.mass(),px:m.x,py:m.y,L:m.L,relativeLDrift:(m.L-mom.L)/Math.max(Math.abs(mom.L),Lscale*1e-12,1e-100),normalizedPDrift:Math.hypot(m.x-mom.x,m.y-mom.y)/Math.max(1e-100,Pscale),relativeEnergyDrift:(e.total-initial.total)/Escale,energy:e.total,kinetic:e.kinetic,gravity:e.gravity,compression:e.compression,thermal:e.thermal,planet:a.planet,disk:a.disk,escaped:a.escaped,unclassified:a.unclassified,outsideRoche:a.outsideRoche,outsideContact:a.outsideContact,circularizable:a.circularizable,Lplanet:a.Lplanet,Ldisk:a.Ldisk,Lescaped:a.Lescaped,candidateCount:candidates.length,safeCandidateCount:safe.length,maxEstimatedOrbits:Math.max(0,...safe.map(q=>q.orbits)),maxSampledPhaseOrbits:Math.max(0,...safe.map(q=>q.phaseOrbits))};
emit({type:"checkpoint",...r,host:a.host,candidates:history.map(({members,...q})=>({...q,provenance:provenance(f.p,members,q0()),memberIndices:members})),rejected:a.candidates.filter(x=>x.status!=="self-bound"),massClosure:r.mass-r.planet-r.disk-r.escaped-r.unclassified,radiatedEnergy:0});
function q0(){return q.n1}
row(r);last=r;lastCheckpoint=w.t;dtMin=Infinity;dtMax=0}
try{observeContact();checkpoint();next=cadence;while(w.t<end-1e-12){if(steps>=maxSteps){stop="step-limit";break}if((performance.now()-start)/1000>=maxWall){stop="wall-limit";break}
const dt=f.step(Math.min(end-w.t,Math.max(1e-10,next-w.t)));if(model==="quadrupole"&&n>256&&f.gravityBackend!=="quadrupole-wasm")throw Error("Compiled quadrupole not selected");if(!(dt>1e-12&&Number.isFinite(dt))){stop="invalid-timestep";break}w.t+=dt;steps++;dtMin=Math.min(dtMin,dt);dtMax=Math.max(dtMax,dt);observeContact();if(w.t>=next-1e-12){checkpoint();next+=cadence}}
if(w.t>lastCheckpoint+1e-12)checkpoint();
if(stop!=="completed"||w.t<end-1e-12)incomplete++;
emit({type:"end",case:c.name,seed,resolution:n,stop,steps,tSeconds:w.t*P.DAY,firstKernelOverlap:support,nominalContact:nominal,last,validatedSatellite:false,reason:"Snapshot binding and sampled phase are diagnostics, not independently validated continuous ten-orbit survival"});
console.log(JSON.stringify({case:c.name,seed,resolution:n,stop,tSeconds:w.t*P.DAY,steps,nominalContact:nominal,safeCandidateCount:last?.safeCandidateCount,maxEstimatedOrbits:last?.maxEstimatedOrbits,maxSampledPhaseOrbits:last?.maxSampledPhaseOrbits}))}catch(error){emit({type:"error",case:c.name,seed,resolution:n,steps,tSeconds:w.t*P.DAY,error:String(error.stack||error)});throw error}}
emit({type:"campaign",model,suite,sizes,seeds,hours,cadenceSeconds:cadence*P.DAY,maxSteps,maxWall,variation,node:process.version,platform:process.platform,arch:process.arch});
for(const c of cases)for(const n of sizes)for(const seed of seeds)main(c,n,seed);
console.log("Exports: "+json+" and "+csv);

if(args["require-complete"]==="1"&&incomplete)process.exitCode=1;
