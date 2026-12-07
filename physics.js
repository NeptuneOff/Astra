/* ASTRA — AU / M☉ / jour; gravitation newtonienne, KDK Verlet */
"use strict";
const G=0.0002959122082855911, AU=149597870700, MS=1.98847e+30, DAY=86400;
class Engine {
 constructor(bodies=[]){this.bodies=bodies.map(b=>({...b}));this.t=0;this.events=[];this.dissipated=0}
 acceleration(){const b=this.bodies,a=b.map(()=>({x:0,y:0}));for(let i=0;i<b.length;i++)for(let j=i+1;j<b.length;j++){let dx=b[j].x-b[i].x,dy=b[j].y-b[i].y,r2=dx*dx+dy*dy;if(!r2)continue;let f=G/(r2*Math.sqrt(r2));a[i].x+=f*b[j].m*dx;a[i].y+=f*b[j].m*dy;a[j].x-=f*b[i].m*dx;a[j].y-=f*b[i].m*dy}if(this.extraAcceleration)this.extraAcceleration(b,a);return a}
 energy(){let E=0;for(let i=0;i<this.bodies.length;i++){const a=this.bodies[i];E+=.5*a.m*(a.vx*a.vx+a.vy*a.vy);for(let j=i+1;j<this.bodies.length;j++){const b=this.bodies[j],r=Math.hypot(a.x-b.x,a.y-b.y);if(r)E-=G*a.m*b.m/r}}return E+(this.extraPotential?this.extraPotential(this.bodies):0)}
 momentum(){return this.bodies.reduce((p,b)=>({x:p.x+b.m*b.vx,y:p.y+b.m*b.vy,L:p.L+b.m*(b.x*b.vy-b.y*b.vx)}),{x:0,y:0,L:0})}
 center(){let m=0,x=0,y=0,vx=0,vy=0;for(const b of this.bodies){m+=b.m;x+=b.m*b.x;y+=b.m*b.y;vx+=b.m*b.vx;vy+=b.m*b.vy}return m?{x:x/m,y:y/m,vx:vx/m,vy:vy/m}:{x:0,y:0,vx:0,vy:0}}
 recenter(){const c=this.center();for(const b of this.bodies){b.x-=c.x;b.y-=c.y;b.vx-=c.vx;b.vy-=c.vy}}
 stepLimit(max=2){let h=max;const b=this.bodies;for(let i=0;i<b.length;i++)for(let j=i+1;j<b.length;j++){const a=b[i],c=b[j],r=Math.hypot(c.x-a.x,c.y-a.y),v=Math.hypot(c.vx-a.vx,c.vy-a.vy);if(!r)continue;h=Math.min(h,.025*Math.sqrt(r*r*r/(G*(a.m+c.m))));if(v)h=Math.min(h,.025*r/v)}if(this.atmosphereLimit)h=this.atmosphereLimit(h);return this.tracerLimit?this.tracerLimit(h):h}
 merge(i,j){const a=this.bodies[i],b=this.bodies[j],m=a.m+b.m,big=a.m>=b.m?a:b;const before=this.energy();const vrel=Math.hypot(a.vx-b.vx,a.vy-b.vy)*AU/DAY;const n={...big,m,x:(a.x*a.m+b.x*b.m)/m,y:(a.y*a.m+b.y*b.m)/m,vx:(a.vx*a.m+b.vx*b.m)/m,vy:(a.vy*a.m+b.vy*b.m)/m,r:Math.cbrt(a.r**3+b.r**3)};const fragments=this.onMerge?this.onMerge(a,b,n,vrel)||[]:[];this.bodies[i]=n;this.bodies.splice(j,1);this.bodies.push(...fragments);this.dissipated+=before-this.energy();this.events.push({t:this.t,x:n.x,y:n.y,text:a.name+" + "+b.name+" | "+(vrel/1000).toFixed(2)+" km/s"+(fragments.length?" | "+fragments.length+" fragments":"")});if(this.events.length>80)this.events.shift()}
 contact(i,j){const a=this.bodies[i],b=this.bodies[j];if(this.onContact){const before=this.energy();if(this.onContact(a,b)){this.dissipated+=before-this.energy();this.events.push({t:this.t,x:(a.x+b.x)/2,y:(a.y+b.y)/2,text:"Rebond : "+a.name+" / "+b.name});if(this.events.length>80)this.events.shift();return}}this.merge(i,j)}
 overlaps(){let count=0;restart:while(count<Math.max(32,this.bodies.length*4)){for(let i=0;i<this.bodies.length;i++)for(let j=i+1;j<this.bodies.length;j++){const a=this.bodies[i],b=this.bodies[j];if(Math.hypot(a.x-b.x,a.y-b.y)<=a.r+b.r){this.contact(i,j);count++;continue restart}}break}}
 firstContact(h){let best=h,hit=null;const b=this.bodies;for(let i=0;i<b.length;i++)for(let j=i+1;j<b.length;j++){let dx=b[j].x-b[i].x,dy=b[j].y-b[i].y,vx=b[j].vx-b[i].vx,vy=b[j].vy-b[i].vy,R=b[i].r+b[j].r,A=vx*vx+vy*vy,B=dx*vx+dy*vy,C=dx*dx+dy*dy-R*R;if(C<=0){if(B<0||C<-R*R*1e-10)return {i,j,t:0};continue}if(!A||B>=0)continue;const D=B*B-A*C;if(D<0)continue;const t=C/(-B+Math.sqrt(D));if(t>=0&&t<=best){best=t;hit={i,j,t}}}return hit}
 drift(h){let left=h,n=0;while(left>0&&n<256){const hit=this.firstContact(left),dt=hit?hit.t:left;for(const b of this.bodies){b.x+=b.vx*dt;b.y+=b.vy*dt}this.t+=dt;left=Math.max(0,left-dt);if(!hit)return;this.contact(hit.i,hit.j);this.overlaps();n++}if(left>0){for(const b of this.bodies){b.x+=b.vx*left;b.y+=b.vy*left}this.t+=left;this.overlaps()}}
 step(h){if(!Number.isFinite(h)||h<=0)return;this.overlaps();const a=this.acceleration();for(let i=0;i<this.bodies.length;i++){const b=this.bodies[i];b.vx+=a[i].x*h/2;b.vy+=a[i].y*h/2}if(this.beforeDrift)this.beforeDrift(this,h);this.drift(h);if(this.afterDrift)this.afterDrift(this,h);const c=this.acceleration();for(let i=0;i<this.bodies.length;i++){const b=this.bodies[i];b.vx+=c[i].x*h/2;b.vy+=c[i].y*h/2}this.overlaps();if(this.afterStep)this.afterStep(this,h)}
 advance(days,budget=400){let left=days,steps=0;this.overlaps();while(left>1e-12&&steps<budget){const h=this.stepLimit(Math.min(left,Math.max(2,this.maxStep||2)));if(!Number.isFinite(h)||h<=1e-12)break;this.step(h);left-=h;steps++}return {advanced:days-left,remaining:left,steps}}
 orbit(b,primary){if(!b||!primary||b===primary)return null;const x=b.x-primary.x,y=b.y-primary.y,vx=b.vx-primary.vx,vy=b.vy-primary.vy,r=Math.hypot(x,y),mu=G*(b.m+primary.m);if(!r)return null;const v2=vx*vx+vy*vy,h=x*vy-y*vx,energy=v2/2-mu/r,e=Math.sqrt(Math.max(0,1+2*energy*h*h/(mu*mu))),a=energy===0?Infinity:-mu/(2*energy);return {a,e,period:a>0?2*Math.PI*Math.sqrt(a**3/mu):null,peri:h*h/(mu*(1+e)),apo:e<1?a*(1+e):null,v:Math.sqrt(v2)*AU/DAY/1000}}
}
function body(name,m,rkm,x,y,vx,vy,color){return {id:name+"-"+Math.random().toString(36).slice(2,9),name,m,r:rkm*1000/AU,x,y,vx,vy,color}}
function scenario(name){
const sun=()=>body("Soleil",1,695700,0,0,0,0,"#ffca73");
const orbit=(n,m,r,a,e,angle,c,host)=>{const d=a*(1-e),v=Math.sqrt(G*(host.m+m)*(1+e)/d),s=Math.sin(angle),k=Math.cos(angle);return body(n,m,r,host.x+d*k,host.y+d*s,host.vx-v*s,host.vy+v*k,c)};
let b=[];
if(name==="binary"){let d=.5,v=Math.sqrt(G*.8/(4*d));b=[body("A",.8,600000,-d,0,0,-v,"#ffbf6a"),body("B",.8,600000,d,0,0,v,"#b2d8ff")];b.push(body("Circumbinaire",3e-6,6371,3,0,0,Math.sqrt(G*1.6/3),"#72cbdc"))}
else if(name==="earth"){let e=body("Terre",3.0034896e-6,6371,0,0,0,0,"#75b9ff");b=[e,orbit("Lune",3.694e-8,1737.4,.0025696,.0549,0,"#c6c3b6",e)]}
else if(name==="sphimpact"){const a=body("Proto-Terre A",3e-6,6371,0,0,0,0,"#70b3ff"),c=body("Proto-Terre B",3e-6,6371,2.01*a.r,0,0,0,"#df8a63"),R=Math.cbrt(a.r**3+c.r**3),v=2.5*Math.sqrt(G*(a.m+c.m)/R);a.vx=v;c.vx=-v;b=[a,c]}
else if(name==="collision"){b=[body("Terre A",3e-6,6371,-.00015,0,.0015,0,"#70b3ff"),body("Terre B",3e-6,6371,.00015,0,-.0015,0,"#df8a63")]}
else if(name==="empty"){b=[]}
else {let s=sun();b=[s];const p=[["Mercure",1.6601e-7,2439.7,.3871,.2056,1.3,"#a9a29a"],["Vénus",2.4478e-6,6051.8,.7233,.0068,2.1,"#e1ba7b"],["Terre",3.00349e-6,6371,1,.0167,.25,"#70b3ff"],["Mars",3.227e-7,3389.5,1.5237,.0934,4.2,"#d87855"],["Jupiter",.0009546,69911,5.203,.0489,.8,"#d9b393"],["Saturne",.0002858,58232,9.537,.0565,3.8,"#e9cd91"],["Uranus",.00004366,25362,19.19,.0472,5.3,"#88d7d4"],["Neptune",.00005151,24622,30.07,.0086,2.9,"#5579dc"]];for(const q of p)b.push(orbit(...q,s));if(name==="inner")b=b.slice(0,5)}
const engine=new Engine(b);engine.recenter();return engine}
const AstraPhysics={G,AU,MS,DAY,Engine,body,scenario};
if(typeof module!=="undefined")module.exports=AstraPhysics;
if(typeof window!=="undefined")window.AstraPhysics=AstraPhysics;
