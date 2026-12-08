"use strict";
const assert=require("node:assert/strict"),{performance}=require("node:perf_hooks"),A=require("./sph-parallel.cjs"),F=require("./fluid.js"),W=require("./sph-world.js");
function exact(a,b){return a.ax.every((v,i)=>Object.is(v,b.ax[i])&&Object.is(a.ay[i],b.ay[i])&&Object.is(a.du[i],b.du[i]))}
function median(a){return a.sort((x,y)=>x-y)[Math.floor(a.length/2)]}
(async()=>{for(const workers of [2,4]){const pool=A.createPool(workers),ws=A.createWorkspace();try{
 let cases=0;for(const scene of ["fluidimpact","fluidmoon","fluidtide","fluidsulfide"])for(const n of [128,257,1024]){
 const f=W.scene(scene,n,{seed:7,variation:.35}).setGravityMode("js").setHydroMode("js");
 for(let j=0;j<3;j++){
  const ref=f.forces(),s=A.prepare(f,F,ws),ids=s.indices,edges=s.edges,pending=pool.run(s);
  assert.throws(()=>A.prepare(f,F,ws),/in flight/);await pending;assert(exact(ref,s),scene+" "+n+" step "+j);
  f.kick([],1e-8);const next=f.forces(),again=A.prepare(f,F,ws);assert(again.indices===ids&&again.edges===edges);await pool.run(again);assert(exact(next,again),"cached velocity refresh");
  f.drift(1e-6);cases+=2
 }
 }
 console.log(JSON.stringify({workers,cases,exact:true,workspaceReuse:true}));
 for(const n of [1024,4096,8192]){
 const f=W.scene("fluidimpact",n,{seed:7,variation:.35}).setGravityMode("js").setHydroMode("js"),w=new F.Fluid().setGravityMode("js").setHydroMode("wasm");
 w.restore(f.snapshot());const scratch=A.createWorkspace();f.forces();w.forces();await pool.run(A.prepare(f,F,scratch));
 for(const moving of [false,true]){
 const js=[],wasm=[],fresh=[],resident=[],prep=[],freshPrep=[];
 for(let r=0;r<5;r++){
  if(moving){f.step(1e-4);w.step(1e-4);assert.deepEqual(f.snapshot(),w.snapshot())}
  let t=performance.now();const ref=f.forces();js.push(performance.now()-t);
  t=performance.now();const compiled=w.forces();wasm.push(performance.now()-t);assert(exact(ref,compiled));
  t=performance.now();const a=A.prepare(f,F);freshPrep.push(performance.now()-t);await pool.run(a);fresh.push(performance.now()-t);assert(exact(ref,a));
  t=performance.now();const s=A.prepare(f,F,scratch);prep.push(performance.now()-t);await pool.run(s);resident.push(performance.now()-t);assert(exact(ref,s));
 }
 console.log(JSON.stringify({workers,n,moving,jsMs:median(js),wasmMs:median(wasm),freshParallelMs:median(fresh),residentParallelMs:median(resident),freshPreparationMs:median(freshPrep),residentPreparationMs:median(prep),scope:"force evaluation including preparation; moving invalidates geometry each sample"}));
 }
 }
 }finally{await pool.close()}}})().catch(e=>{console.error(e);process.exitCode=1});
