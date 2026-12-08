"use strict";
const {createHash}=require("node:crypto"),{performance}=require("node:perf_hooks"),{execFileSync}=require("node:child_process"),Module=require("node:module"),path=require("node:path"),P=require("./physics.js"),Current=require("./fluid.js"),Enc=require("./encounter.js"),World=require("./sph-world.js");
function loadBaseline(ref){const src=execFileSync("git",["show",ref+":fluid.js"],{encoding:"utf8"}),m=new Module(path.resolve("fluid-baseline.js"),module);m.filename=path.resolve("fluid-baseline.js");m.paths=module.paths;m._compile(src,m.filename);return m.exports}
const args=process.argv.slice(2),ref=args.find(x=>x.startsWith("--baseline="))?.slice(11),sizes=(args.find(x=>x.startsWith("--sizes="))?.slice(8)||"1024,2048,4096").split(",").map(Number),steps=Number(args.find(x=>x.startsWith("--steps="))?.slice(8)||8),runs=Number(args.find(x=>x.startsWith("--runs="))?.slice(7)||3);
const secondsArg=args.find(x=>x.startsWith("--seconds=")),seconds=secondsArg?Number(secondsArg.slice(10)):null,maxSteps=Number(args.find(x=>x.startsWith("--max-steps="))?.slice(12)||10000);
if((seconds!==null&&(!Number.isFinite(seconds)||seconds<=0))||!Number.isInteger(maxSteps)||maxSteps<1||maxSteps>1000000)throw Error("Invalid fixed-duration benchmark arguments");
if(sizes.some(n=>!Number.isInteger(n)||n<64||n>65536)||!Number.isInteger(steps)||steps<1||steps>200||!Number.isInteger(runs)||runs<1||runs>20)throw Error("Invalid benchmark arguments");
const hydro=args.find(x=>x.startsWith('--hydro='))?.slice(8)||'auto';if(!['auto','js','wasm','scalar'].includes(hydro))throw Error('Invalid hydro backend');
const gravity=args.find(x=>x.startsWith('--gravity='))?.slice(10)||'auto',baselineHydro=args.find(x=>x.startsWith('--baseline-hydro='))?.slice(17)||'auto',baselineGravity=args.find(x=>x.startsWith('--baseline-gravity='))?.slice(19)||'auto';if(!['auto','js','wasm'].includes(gravity)||!['auto','js','wasm'].includes(baselineGravity)||!['auto','js','wasm','scalar'].includes(baselineHydro))throw Error('Invalid baseline or gravity backend');
const scenes=(args.find(x=>x.startsWith("--scenes="))?.slice(9)||"isolated,impact").split(","),requireExact=args.includes("--require-exact"),traceExact=args.includes("--trace-exact");
if(scenes.some(x=>!["isolated","impact","moon","tide","binary","collapse"].includes(x))||scenes.some(x=>!["isolated","impact"].includes(x))&&sizes.some(n=>n<128)||(requireExact||traceExact)&&!ref)throw Error("Invalid benchmark scenes or exact gate without baseline");
const Baseline=ref?loadBaseline(ref):null,median=a=>a.slice().sort((x,y)=>x-y)[Math.floor(a.length/2)];
function initial(n,scene){if(!["isolated","impact"].includes(scene))return World.scene("fluid"+scene,n,{seed:7,variation:.35}).snapshot();const f=new Current.Fluid();if(scene==="impact"){const q=Enc.setup({count:n,speed:15,offset:.55});f.add(q.a,q.n1,.32,null,true);f.add(q.b,q.n2,.3,null,true)}else f.add({m:3e-6,r:6371000/P.AU,x:0,y:0,vx:0,vy:0},n,.32,null,true);return f.snapshot()}
function simulate(F,snapshot){
 const f=new F.Fluid();if(f.setHydroMode)f.setHydroMode(F===Current?hydro:baselineHydro);if(f.setGravityMode)f.setGravityMode(F===Current?gravity:baselineGravity);f.restore(snapshot);const initialEnergy=f.energy(),mom=f.momentum(),mass0=f.mass(),target=seconds===null?null:seconds/P.DAY;
 let elapsed=0,days=0,peakRss=process.memoryUsage().rss,peakHeap=process.memoryUsage().heapUsed;const timings=[],trace=traceExact?createHash("sha256"):null,timeBytes=new Float64Array(2);
 for(let i=0;i<(target===null?steps:maxSteps);i++){
  const remaining=target===null?1e-4:target-days;if(remaining<=1e-12)break;
  const h=Math.min(1e-4,remaining),t=performance.now(),dt=f.step?f.step(h):f.limit([],h);
  if(!Number.isFinite(dt)||dt<=0)break;if(!f.step){f.kick([],dt/2);f.drift(dt);f.kick([],dt/2)}
  const ms=performance.now()-t;timings.push(ms);elapsed+=ms;days+=dt;
  // Trace only in the verification run; do not time hashing or copying.
  if(trace){timeBytes[0]=dt;timeBytes[1]=days;trace.update(Buffer.from(timeBytes.buffer));const packed=f.pack();trace.update(Buffer.from(packed.buffer,packed.byteOffset,packed.byteLength))}
  const mem=process.memoryUsage();peakRss=Math.max(peakRss,mem.rss);peakHeap=Math.max(peakHeap,mem.heapUsed);
 }
 const end=f.momentum(),ordered=timings.slice().sort((a,b)=>a-b),pct=q=>ordered.length?ordered[Math.max(0,Math.ceil(q*ordered.length)-1)]:null;
 const complete=target===null?timings.length===steps:target-days<=1e-12&&days>0;
 return {ms:timings.length?elapsed/timings.length:null,elapsedMs:elapsed,secondsAdvanced:days*P.DAY,simulatedSecondsPerRealSecond:elapsed>0?days*P.DAY*1000/elapsed:null,completedSteps:timings.length,complete,hydroBackend:f.hydroBackend??'js',gravityBackend:f.gravityBackend??'js',p95Ms:pct(.95),p99Ms:pct(.99),sampledPeakRssBytes:peakRss,sampledPeakHeapBytes:peakHeap,energyDrift:Math.abs(f.energy()-initialEnergy)/Math.max(1e-100,Math.abs(initialEnergy)),momentumError:Math.hypot(end.x-mom.x,end.y-mom.y),angularMomentumError:Math.abs(end.L-mom.L),mass:f.mass(),massError:Math.abs(f.mass()-mass0),builds:f.neighbourBuilds??null,reuses:f.neighbourReuses??null,trace:trace?trace.digest("hex"):null,state:f.snapshot()}
}
function delta(a,b){if(a.p.length!==b.p.length)return Infinity;let max=0;for(let i=0;i<a.p.length;i++)for(let j=0;j<10;j++){const x=a.p[i][j],y=b.p[i][j];if(!Number.isFinite(x)||!Number.isFinite(y))return Infinity;max=Math.max(max,Math.abs(x-y)/Math.max(1e-20,Math.abs(x),Math.abs(y)))}return max}
function exact(a,b){return a.p.length===b.p.length&&a.p.every((p,i)=>p.every((v,j)=>Number.isFinite(v)&&Object.is(v,b.p[i][j])))}
console.log(JSON.stringify({node:process.version,platform:process.platform,arch:process.arch,steps,runs,seconds,maxSteps,scenes,requireExact,traceExact,hydro,gravity,baselineHydro,baselineGravity,baseline:ref||null,memoryNote:"Sampled process-wide RSS/heap, not isolated engine memory"}));
let failures=0;
for(const scene of scenes)for(const n of sizes){
 const snapshot=initial(n,scene),old=[],next=[];simulate(Current,snapshot);if(Baseline)simulate(Baseline,snapshot);
 for(let r=0;r<runs;r++){if(Baseline&&r%2===0)old.push(simulate(Baseline,snapshot));next.push(simulate(Current,snapshot));if(Baseline&&r%2!==0)old.push(simulate(Baseline,snapshot))}
 const q=next.at(-1),{state,...metrics}=q,allComplete=next.every(q=>q.complete)&&old.every(q=>q.complete),sameDuration=old.length>0&&[...old,...next].every(r=>Math.abs(r.secondsAdvanced-q.secondsAdvanced)<=1e-7),maxDelta=allComplete&&sameDuration?Math.max(...[...old,...next].map(r=>delta(r.state,state))):null,allExact=allComplete&&sameDuration&&[...old,...next].every(r=>exact(r.state,state));
 const allTraceExact=traceExact&&allExact&&[...old,...next].every(r=>r.trace===q.trace);
 if((requireExact&&!allExact)||(traceExact&&!allTraceExact))failures++;
 const a=median(next.map(q=>q.ms)),b=old.length?median(old.map(q=>q.ms)):null,rate=median(next.map(q=>q.simulatedSecondsPerRealSecond)),oldRate=old.length?median(old.map(q=>q.simulatedSecondsPerRealSecond)):null;
 const errors=runs=>runs.length?Object.fromEntries(["energyDrift","momentumError","angularMomentumError","massError"].map(k=>[k,Math.max(...runs.map(r=>r[k]))])):null;
 console.log(JSON.stringify({scene,particles:n,actualParticles:snapshot.p.length,allComplete,sameDuration,medianMsPerStep:a,baselineMsPerStep:b,speedup:allComplete&&b!==null&&a>0?b/a:null,medianSimulatedSecondsPerRealSecond:rate,baselineSimulatedSecondsPerRealSecond:oldRate,throughputSpeedup:allComplete&&oldRate>0&&rate>0?rate/oldRate:null,maxRelativeStateDelta:maxDelta,allExact,allTraceExact:traceExact?allTraceExact:null,comparedRuns:old.length+next.length,worstConservation:errors(next),baselineWorstConservation:errors(old),...metrics}))
}

if(failures){console.error("Exact baseline/trace gate failed in "+failures+" scenario(s)");process.exitCode=1}
