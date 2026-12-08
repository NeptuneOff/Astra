"use strict";
// Diagnostic only: separate tree potential error, integration and thermal floor.
// Never changes production defaults or the independent orbital acceptance gate.
const {performance}=require("node:perf_hooks"),P=require("./physics.js"),F=require("./fluid.js"),S=require("./sph-world.js"),Q=require("./sph-quadrupole.cjs");
const args=Object.fromEntries(process.argv.slice(2).map(s=>{const m=/^--([a-z-]+)=(.+)$/.exec(s);if(!m)throw Error("Invalid argument "+s);return [m[1],m[2]]}));
const mode=args.mode??"quad",theta=Number(args.theta??.45),scale=Number(args.scale??1),orbits=Number(args.orbits??.25),maxWall=Number(args["max-wall"]??420);
if(!["quad","mono","quad-wasm"].includes(mode)||![0,.2,.45].includes(theta)||![.5,1].includes(scale)||!(orbits>0&&orbits<=1)||!(maxWall>0&&Number.isFinite(maxWall)))throw Error("Invalid diagnostic configuration");
function fixture(){
 const f=new F.Fluid(),R=4e-5,m=3e-6,d=8*R,n=512,n1=Math.round(n*.6),rng=S.rng(4821);
 f.add({m,r:R,x:0,y:0,vx:0,vy:0},n1,.32,null,true,rng,.35);
 f.add({m:m*.03,r:R*.31,x:d,y:0,vx:0,vy:0},n-n1,.25,null,true,rng,.35);
 const q=S.circular(f.p.slice(0,n1),f.p.slice(n1));for(let i=n1;i<n;i++)f.p[i][4]=q.speed;
 return {snapshot:f.snapshot(),T:2*Math.PI*d/q.speed}
}
function instrument(f,theta,scale){
 const original=f.forces.bind(f);f.forces=(bodies=[],ignored,limiter=null,internal=false)=>original(bodies,theta,limiter,internal);
 let clipped=0,clips=0;
 function kick(dt,g){for(let i=0;i<f.p.length;i++){const p=f.p[i],u=p[5]+g.du[i]*dt;if(u<0){clipped-=u*p[0];clips++}}f.kick([],dt,null,g,true)}
 return {step(max){const dt=Math.min(max,f.limit([],max/scale,true,true)*scale),g=f.preparedForces;f.preparedForces=null;if(!(dt>1e-12))return 0;kick(dt/2,g);f.drift(dt);kick(dt/2,f.forces([],theta,null,true));return dt},clipped:()=>clipped,clips:()=>clips}
}
const {snapshot,T}=fixture(),reference=new F.Fluid().setGravityMode("js").setHydroMode("js"),probe=new F.Fluid().setGravityMode("js").setHydroMode("js");
reference.restore(snapshot);probe.restore(snapshot);const check=instrument(probe,.45,1);
for(let i=0;i<5;i++){if(reference.step(T/500)!==check.step(T/500)||JSON.stringify(reference.snapshot())!==JSON.stringify(probe.snapshot()))throw Error("Instrumented default step differs from production")}
const f=new F.Fluid().setGravityMode("wasm").setHydroMode("wasm");f.restore(snapshot);if(mode==="quad")f.evaluateGravity=(c,ignored,ax,ay)=>Q.quadrupole(c.root,f.p,P.G,theta,ax,ay);if(mode==="quad-wasm"){const compiled=require("./sph-quadrupole-wasm.cjs").createQuadrupole();f.evaluateGravity=(c,ignored,ax,ay)=>compiled.run(c.root,c.columns,ax,ay,P.G,theta)}const engine=instrument(f,theta,scale);
function energy(){const e=f.energyComponents(),g=F.gravity(f.geometry(.45).root,f.p,null,null,0).E;return {...e,directGravity:g,directTotal:e.total-e.gravity+g}}
const E=energy(),den=Math.max(1e-100,Math.abs(E.directTotal)),start=performance.now(),target=T*orbits;
let days=0,steps=0,next=0,stop="completed",maxTreeDrift=0,maxDirectDrift=0;
function sample(){const e=energy(),treeDrift=(e.total-E.total)/den,directDrift=(e.directTotal-E.directTotal)/den,potentialError=(e.gravity-e.directGravity)/den;maxTreeDrift=Math.max(maxTreeDrift,Math.abs(treeDrift));maxDirectDrift=Math.max(maxDirectDrift,Math.abs(directDrift));console.log(JSON.stringify({type:"sample",mode,theta,scale,t:days/T,steps,treeDrift,directDrift,potentialError,clippedEnergy:engine.clipped()/den,clipCount:engine.clips(),thermal:(e.thermal-E.thermal)/den,compression:(e.compression-E.compression)/den,kinetic:(e.kinetic-E.kinetic)/den,hydro:f.hydroBackend,gravity:f.gravityBackend}))}
sample();next=T/100;
while(target-days>1e-12){if(performance.now()-start>maxWall*1000){stop="wall-limit";break}const dt=engine.step(Math.min(T/500,target-days));if(!(dt>0&&Number.isFinite(dt))){stop="invalid-timestep";break}days+=dt;steps++;if(days>=next){sample();next+=T/100}}
sample();console.log(JSON.stringify({type:"summary",mode,theta,scale,orbits,completedOrbits:days/T,steps,stop,maxTreeDrift,maxDirectDrift,energyTargetMet:maxDirectDrift<1e-4,boundAggregates:f.clusters().filter(g=>g.bound).length,clippedEnergy:engine.clipped()/den,clipCount:engine.clips(),wallSeconds:(performance.now()-start)/1000,defaultInstrumentationExact:true}));
if(stop!=="completed")process.exitCode=1;
