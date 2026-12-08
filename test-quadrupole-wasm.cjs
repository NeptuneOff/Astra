"use strict";
const assert=require("node:assert/strict"),{performance}=require("node:perf_hooks"),P=require("./physics.js"),F=require("./fluid.js"),S=require("./sph-world.js"),Q=require("./sph-quadrupole.cjs"),K=require("./sph-kernels.js"),C=require("./sph-quadrupole-wasm.cjs");
const compiled=C.createQuadrupole(),embedded=Q.createQuadrupole(),mono=K.createGravity();
function run(f,mode,theta,force=true){
 const p=f.p,n=p.length,cols=f.gravityColumns(),root=F.tree(p,null,cols),ax=force?new Float64Array(n):null,ay=force?new Float64Array(n):null;
 const stats=mode==="quad-js"?Q.quadrupole(root,p,P.G,theta,ax,ay):mode==="quad-wasm"?compiled.run(root,cols,ax,ay,P.G,theta):mode==="quad-embedded"?embedded.run(root,cols,ax,ay,P.G,theta):mono.run(root,cols,ax,ay,P.G,theta,false);
 return {...stats,ax,ay}
}
function same(a,b){assert(Object.is(a.E,b.E));assert.equal(a.exact,b.exact);assert.equal(a.approx,b.approx);if(a.ax)assert(a.ax.every((v,i)=>Object.is(v,b.ax[i])&&Object.is(a.ay[i],b.ay[i])))}
let cases=0;
for(const name of ["fluidimpact","fluidmoon","fluidtide","fluidcollapse","fluidsulfide"])for(const n of [257,1024,128]){
 const f=S.scene(name,n,{seed:7,variation:.35}).setGravityMode("js").setHydroMode("js");
 for(let j=0;j<2;j++){for(const theta of [0,.2,.45]){same(run(f,"quad-js",theta),run(f,"quad-wasm",theta));same(run(f,"quad-js",theta,false),run(f,"quad-wasm",theta,false));same(run(f,"quad-wasm",theta),run(f,"quad-embedded",theta));same(run(f,"quad-wasm",theta,false),run(f,"quad-embedded",theta,false));cases+=4}f.step(1e-4)}
}
console.log(JSON.stringify({exactComparisons:cases,compiled:true,embedded:true}));
function median(a){return a.sort((x,y)=>x-y)[Math.floor(a.length/2)]}
for(const n of [1024,4096,8192,16384]){
 const f=S.scene("fluidmoon",n,{seed:7,variation:.35}),modes=[["mono-wasm",.45],["mono-wasm",.2],["quad-js",.45],["quad-wasm",.45]],samples=modes.map(()=>[]);
 for(const m of modes)run(f,...m);
 for(let j=0;j<5;j++)for(let k=0;k<modes.length;k++){const i=(j+k)%modes.length,t=performance.now();run(f,...modes[i]);samples[i].push(performance.now()-t)}
 console.log(JSON.stringify({n,scope:"tree, columns, all transfers, forces and validation",times:modes.map(([mode,theta],i)=>({mode,theta,ms:median(samples[i])}))}));
}
