"use strict";
const assert=require("node:assert/strict"),{performance}=require("node:perf_hooks"),P=require("./physics.js"),F=require("./fluid.js"),W=require("./sph-world.js"),Q=require("./sph-quadrupole.cjs");
function result(p,mode,theta){const ax=new Float64Array(p.length),ay=new Float64Array(p.length),root=F.tree(p),q=mode==="quad"?Q.quadrupole(root,p,P.G,theta,ax,ay):F.gravity(root,p,ax,ay,theta);return {...q,ax,ay}}
function metrics(p,a,b){let err=0,norm=0,px=0,py=0,L=0,pnorm=0,lnorm=0;for(let i=0;i<p.length;i++){const m=p[i][0],x=b.ax[i],y=b.ay[i];err+=m*((a.ax[i]-x)**2+(a.ay[i]-y)**2);norm+=m*(a.ax[i]**2+a.ay[i]**2);px+=m*x;py+=m*y;L+=m*(p[i][1]*y-p[i][2]*x);pnorm+=m*Math.hypot(x,y);lnorm+=m*Math.hypot(p[i][1],p[i][2])*Math.hypot(x,y)}return {rms:Math.sqrt(err/norm),energy:Math.abs(b.E-a.E)/Math.abs(a.E),net:Math.hypot(px,py)/pnorm,torque:Math.abs(L)/lnorm}}
function median(a){return a.sort((x,y)=>x-y)[Math.floor(a.length/2)]}
for(const scene of ["fluidimpact","fluidmoon","fluidtide","fluidcollapse"])for(const n of [257,1024]){
 const p=W.scene(scene,n,{seed:7,variation:.35}).p,a=result(p,"direct",0),b=result(p,"mono",.45),q=result(p,"quad",.45),m=metrics(p,a,b),v=metrics(p,a,q);
 assert.equal(b.exact,q.exact);assert.equal(b.approx,q.approx);assert(v.net<1e-12&&v.torque<1e-12);assert(v.rms<m.rms&&v.energy<m.energy);
 const z=result(p,"quad",0);assert(metrics(p,a,z).rms<1e-15&&z.E===a.E);
 console.log(JSON.stringify({scene,n,mono:m,quadrupole:v,forceImprovement:m.rms/v.rms,exact:q.exact,approx:q.approx}));
}
const p=W.scene("fluidmoon",257,{seed:7,variation:.35}).p,q=result(p,"quad",.45),i=20,eps=p[i][6]*1e-5,copy=()=>p.map(q=>q.slice()),a=copy(),b=copy();a[i][1]+=eps;b[i][1]-=eps;const ea=result(a,"quad",.45),eb=result(b,"quad",.45),fd=-(ea.E-eb.E)/(2*eps*p[i][0]);assert.equal(ea.exact,q.exact);assert.equal(eb.exact,q.exact);assert.equal(ea.approx,q.approx);assert.equal(eb.approx,q.approx);assert(Math.abs(fd-q.ax[i])/Math.abs(q.ax[i])<1e-5);console.log(JSON.stringify({finiteDifferenceRelativeError:Math.abs(fd-q.ax[i])/Math.abs(q.ax[i])}));
for(const n of [1024,4096,8192]){
 const p=W.scene("fluidmoon",n,{seed:7,variation:.35}).p;const modes=[["mono",.45],["mono",.2],["quad",.45]],samples=modes.map(()=>[]);
 for(const [m,t] of modes)result(p,m,t);
 for(let j=0;j<5;j++)for(let k=0;k<modes.length;k++){const i=(j+k)%modes.length,t=performance.now();result(p,...modes[i]);samples[i].push(performance.now()-t)}
 console.log(JSON.stringify({n,scope:"tree construction and JS gravity only",times:modes.map(([mode,theta],i)=>({mode,theta,ms:median(samples[i])}))}));
}
