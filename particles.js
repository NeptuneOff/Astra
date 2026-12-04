"use strict";
function createParticles(P){
const {G}=P, MAX=5000;
function seedRandom(seed){let s=seed>>>0;return ()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s/4294967296}}
class Tracers{
 constructor(){this.x=new Float64Array(MAX);this.y=new Float64Array(MAX);this.vx=new Float64Array(MAX);this.vy=new Float64Array(MAX);this.active=new Uint8Array(MAX);this.count=0;this.alive=0}
 limit(bodies,max){let h=max;for(let i=0;i<this.count;i++){if(!this.active[i])continue;for(const b of bodies){const dx=b.x-this.x[i],dy=b.y-this.y[i],r=Math.hypot(dx,dy);if(r<=b.r)continue;const v=Math.hypot(b.vx-this.vx[i],b.vy-this.vy[i]);h=Math.min(h,.035*Math.sqrt(r*r*r/(G*b.m)));if(v)h=Math.min(h,.035*r/v)}}return h}
 clear(){this.count=0;this.alive=0;this.active.fill(0)}
 ring(host,n,inner,outer,seed=1){if(!Number.isFinite(n))return 0;if(this.count!==this.alive)this.restore(this.snapshot());n=Math.min(MAX-this.count,Math.max(0,Math.trunc(n)));if(!host||!Number.isFinite(inner)||!Number.isFinite(outer)||inner<=host.r||outer<=inner)return 0;let random=seedRandom(seed);for(let i=0;i<n;i++){let a=random()*2*Math.PI,r=Math.sqrt(inner*inner+(outer*outer-inner*inner)*random()),v=Math.sqrt(G*host.m/r),j=this.count++;this.x[j]=host.x+r*Math.cos(a);this.y[j]=host.y+r*Math.sin(a);this.vx[j]=host.vx-v*Math.sin(a);this.vy[j]=host.vy+v*Math.cos(a);this.active[j]=1;this.alive++}return n}
 kick(bodies,h){for(let i=0;i<this.count;i++){if(!this.active[i])continue;let ax=0,ay=0;for(const b of bodies){let dx=b.x-this.x[i],dy=b.y-this.y[i],r2=dx*dx+dy*dy;if(r2<=b.r*b.r){this.active[i]=0;this.alive--;break}let f=G*b.m/(r2*Math.sqrt(r2));ax+=dx*f;ay+=dy*f}if(!this.active[i])continue;this.vx[i]+=ax*h;this.vy[i]+=ay*h}}
 drift(bodies,h){for(let i=0;i<this.count;i++){if(!this.active[i])continue;const x=this.x[i],y=this.y[i],dx=this.vx[i]*h,dy=this.vy[i]*h;this.x[i]+=dx;this.y[i]+=dy;for(const b of bodies){const rx=x-b.x,ry=y-b.y,sx=dx-b.vx*h,sy=dy-b.vy*h,den=sx*sx+sy*sy,u=den?Math.max(0,Math.min(1,-(rx*sx+ry*sy)/den)):0;if((rx+u*sx)**2+(ry+u*sy)**2<=b.r*b.r){this.active[i]=0;this.alive--;break}}}}
 snapshot(){let a=[];for(let i=0;i<this.count;i++)if(this.active[i])a.push([this.x[i],this.y[i],this.vx[i],this.vy[i]]);return a}
 restore(a){this.clear();if(!Array.isArray(a)||a.length>MAX||a.some(q=>!Array.isArray(q)||q.length!==4||!q.every(Number.isFinite)))throw Error("Traceurs invalides");for(const q of a){let i=this.count++;[this.x[i],this.y[i],this.vx[i],this.vy[i]]=q;this.active[i]=1;this.alive++}}
}
return {Tracers,MAX}
}
if(typeof module!=="undefined")module.exports=createParticles(require("./physics.js"));
if(typeof window!=="undefined")window.AstraParticles=createParticles(window.AstraPhysics);
