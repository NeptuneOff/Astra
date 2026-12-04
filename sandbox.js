"use strict";
function createTools(P){
const {G,AU,DAY}=P;
function clone(x){return JSON.parse(JSON.stringify(x))}
function snapshot(sim,cam,selected,seq){return clone({version:2,bodies:sim.bodies,t:sim.t,events:sim.events,dissipated:sim.dissipated,cam:{x:cam.x,y:cam.y,s:cam.s,lock:cam.lock},selected,seq})}
function validate(d){if(!d||!Array.isArray(d.bodies)||d.bodies.length>200||!Number.isFinite(d.t)||d.t<0)throw Error("Univers invalide");const ids=new Set();for(const b of d.bodies){if(!b||typeof b.id!=="string"||ids.has(b.id)||typeof b.name!=="string"||b.name.length>150||!/^#[0-9a-f]{6}$/i.test(b.color)||!["m","r","x","y","vx","vy"].every(k=>Number.isFinite(b[k]))||b.m<=0||b.r<=0)throw Error("Astre invalide");ids.add(b.id);if(b.climate){const c=b.climate;if(!["temp","albedo","emissivity","luminosity","capacity","internal"].every(k=>Number.isFinite(c[k]))||c.temp<0||c.albedo<0||c.albedo>1||c.emissivity<=0||c.emissivity>1||c.luminosity<0||c.capacity<1||c.internal<0)throw Error("Climat invalide")}}return clone({version:2,bodies:d.bodies,t:d.t,events:Array.isArray(d.events)?d.events.filter(e=>e&&Number.isFinite(e.t)&&typeof e.text==="string").slice(-80):[],dissipated:Number.isFinite(d.dissipated)?d.dissipated:0,cam:d.cam,selected:ids.has(d.selected)?d.selected:null,seq:Number.isSafeInteger(d.seq)&&d.seq>=0?d.seq:0})}
class History {constructor(limit=40){this.limit=limit;this.past=[];this.future=[]}push(s){this.past.push(clone(s));if(this.past.length>this.limit)this.past.shift();this.future=[]}undo(s){if(!this.past.length)return null;this.future.push(clone(s));return this.past.pop()}redo(s){if(!this.future.length)return null;this.past.push(clone(s));return this.future.pop()}}
function primary(b,bodies){let best=null,f=-1;for(const q of bodies){if(q===b)continue;const a=q.m/Math.max(1e-30,(q.x-b.x)**2+(q.y-b.y)**2);if(a>f){best=q;f=a}}return best}
function circular(b,p,sign=1){if(!p)return false;let x=b.x-p.x,y=b.y-p.y,r=Math.hypot(x,y);if(r<=b.r+p.r)return false;let v=Math.sqrt(G*(p.m+b.m)/r);b.vx=p.vx-sign*y/r*v;b.vy=p.vy+sign*x/r*v;return true}
function conic(b,p,n=180){if(!p)return [];let x=b.x-p.x,y=b.y-p.y,vx=b.vx-p.vx,vy=b.vy-p.vy,r=Math.hypot(x,y),mu=G*(b.m+p.m),h=x*vy-y*vx;if(!r||!h)return [];let ex=vy*h/mu-x/r,ey=-vx*h/mu-y/r,e=Math.hypot(ex,ey),a=Math.atan2(ey,ex),l=h*h/mu,lim=e<1?Math.PI:Math.acos(-1/e)-.015,pts=[];for(let i=0;i<=n;i++){let t=-lim+2*lim*i/n,d=l/(1+e*Math.cos(t));if(!Number.isFinite(d)||d>r*1000){pts.push(null);continue}pts.push({x:p.x+d*Math.cos(a+t),y:p.y+d*Math.sin(a+t)})}return pts}
function acceleration(b,bodies){let x=0,y=0;for(const q of bodies){if(q===b)continue;let dx=q.x-b.x,dy=q.y-b.y,r=Math.hypot(dx,dy);if(!r)continue;let a=G*q.m/(r*r*r);x+=dx*a;y+=dy*a}return {x,y}}
function relativeVelocity(b,p){return {x:(b.vx-(p?.vx||0))*AU/DAY/1000,y:(b.vy-(p?.vy||0))*AU/DAY/1000}}
return {clone,snapshot,validate,History,primary,circular,conic,acceleration,relativeVelocity}
}
if(typeof module!=="undefined")module.exports=createTools(require("./physics.js"));
if(typeof window!=="undefined")window.AstraTools=createTools(window.AstraPhysics);
