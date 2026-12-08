"use strict";
const assert=require("node:assert/strict"),{performance}=require("node:perf_hooks"),A=require("./sph-parallel.cjs"),F=require("./fluid.js"),W=require("./sph-world.js");
function exact(a,b){return a.ax.every((v,i)=>Object.is(v,b.ax[i])&&Object.is(a.ay[i],b.ay[i])&&Object.is(a.du[i],b.du[i]))}
function median(a){return a.sort((x,y)=>x-y)[Math.floor(a.length/2)]}
(async()=>{for(const workers of [2,4]){const pool=A.createPool(workers);try{
 let cases=0;for(const scene of ["fluidimpact","fluidmoon","fluidtide","fluidsulfide"])for(const n of [128,257,1024]){
 const f=W.scene(scene,n,{seed:7,variation:.35}).setGravityMode("js").setHydroMode("js");
 for(let j=0;j<3;j++){const ref=f.forces(),s=A.prepare(f,F);await pool.run(s);assert(exact(ref,s),scene+" "+n+" step "+j);f.step(1e-4);cases++}
 }
 console.log(JSON.stringify({workers,cases,exact:true}));
 for(const n of [1024,4096,8192]){
 const f=W.scene("fluidimpact",n,{seed:7,variation:.35}).setGravityMode("js").setHydroMode("js"),js=[],wasm=[],multi=[],prep=[];
 f.forces();await pool.run(A.prepare(f,F));
 for(let r=0;r<5;r++){
  f.setHydroMode("js");let t=performance.now();const ref=f.forces();js.push(performance.now()-t);
  f.setHydroMode("wasm");t=performance.now();const compiled=f.forces();wasm.push(performance.now()-t);assert(exact(ref,compiled));
  t=performance.now();const s=A.prepare(f,F);prep.push(performance.now()-t);await pool.run(s);multi.push(performance.now()-t);assert(exact(ref,s));
 }
 console.log(JSON.stringify({workers,n,jsMs:median(js),wasmMs:median(wasm),parallelMs:median(multi),preparationMs:median(prep),scope:"cached geometry full force including preparation"}));
 }
 }finally{await pool.close()}}})().catch(e=>{console.error(e);process.exitCode=1});
