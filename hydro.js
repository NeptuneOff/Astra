"use strict";
function createHydro(){
const gamma=5/3,PI=Math.PI;
function kernel(r,h){let q=r/h,a=10/(7*PI*h*h);if(q>=2)return 0;return a*(q<1?1-1.5*q*q+.75*q*q*q:.25*(2-q)**3)}
function gradient(r,h){let q=r/h,a=10/(7*PI*h*h*h);if(q>=2||r===0)return 0;return a*(q<1?-3*q+2.25*q*q:-.75*(2-q)**2)}
class Hydro{
 constructor(opts={}){this.gamma=gamma;this.h=.22;this.soft=.07;this.t=0;this.p=[];this.reset(opts)}
 reset({count=160,speed=1.5,offset=.3,ratio=.5,viscosity=1}={}){if(![count,speed,offset,ratio,viscosity].every(Number.isFinite))throw Error("Paramètres invalides");count=Math.max(40,Math.min(240,Math.trunc(count)));ratio=Math.max(.05,Math.min(1,ratio));speed=Math.max(0,Math.min(6,speed));offset=Math.max(0,Math.min(1.5,offset));this.viscosity=Math.max(0,Math.min(2,viscosity));this.t=0;this.p=[];let n1=Math.round(count/(1+ratio)),n2=count-n1,ma=1/(1+ratio),mb=ratio/(1+ratio),r1=.8,r2=r1*Math.cbrt(ratio);this.h=2*r1/Math.sqrt(n1);for(const [n,m,R,x,y,vx,kind] of [[n1,ma,r1,-1.3,-offset/2,speed*mb,0],[n2,mb,r2,1.3,offset/2,-speed*ma,1]])for(let i=0;i<n;i++){let a=i*2.399963229728653,r=R*Math.sqrt((i+.5)/n);this.p.push({x:x+r*Math.cos(a),y:y+r*Math.sin(a),vx,vy:0,m:m/n,u:.045,kind,rho:0,ax:0,ay:0,du:0})}this.initial=this.energy();return this}
 density(){const p=this.p,h=this.h;for(const a of p)a.rho=a.m*kernel(0,h);for(let i=0;i<p.length;i++)for(let j=i+1;j<p.length;j++){let a=p[i],b=p[j],w=kernel(Math.hypot(a.x-b.x,a.y-b.y),h);a.rho+=b.m*w;b.rho+=a.m*w}}
 forces(){this.density();const p=this.p,h=this.h,soft=this.soft;for(const a of p){a.ax=0;a.ay=0;a.du=0;a.pressure=(gamma-1)*a.rho*a.u;a.cs=Math.sqrt(Math.max(0,gamma*(gamma-1)*a.u))}
 for(let i=0;i<p.length;i++)for(let j=i+1;j<p.length;j++){let a=p[i],b=p[j],dx=a.x-b.x,dy=a.y-b.y,r2=dx*dx+dy*dy,r=Math.sqrt(r2);const grav=-1/(Math.pow(r2+soft*soft,1.5));let fx=grav*dx,fy=grav*dy;if(r>0&&r<2*h){let vx=a.vx-b.vx,vy=a.vy-b.vy,dot=vx*dx+vy*dy,mu=h*dot/(r2+.01*h*h),rho=(a.rho+b.rho)/2,cs=(a.cs+b.cs)/2,vis=dot<0?(-this.viscosity*cs*mu+2*this.viscosity*mu*mu)/rho:0;let k=-(a.pressure/(a.rho*a.rho)+b.pressure/(b.rho*b.rho)+vis)*gradient(r,h)/r,px=k*dx,py=k*dy;fx+=px;fy+=py;let work=-(vx*px+vy*py)/2;a.du+=b.m*work;b.du+=a.m*work}a.ax+=b.m*fx;a.ay+=b.m*fy;b.ax-=a.m*fx;b.ay-=a.m*fy}}
 step(max=.012){this.forces();let dt=Math.min(.012,max);for(const p of this.p){const v=Math.hypot(p.vx,p.vy),a=Math.hypot(p.ax,p.ay);dt=Math.min(dt,.22*this.h/(p.cs+v+1e-8),.2*Math.sqrt(this.h/(a+1e-8)));if(p.du<0)dt=Math.min(dt,.15*p.u/(-p.du))}dt=Math.max(1e-7,dt);for(const p of this.p){p.vx+=p.ax*dt;p.vy+=p.ay*dt;p.u=Math.max(1e-9,p.u+p.du*dt);p.x+=p.vx*dt;p.y+=p.vy*dt}this.t+=dt;return dt}
 energy(){let E=0;for(let i=0;i<this.p.length;i++){const a=this.p[i];E+=a.m*(.5*(a.vx*a.vx+a.vy*a.vy)+a.u);for(let j=i+1;j<this.p.length;j++){const b=this.p[j];E-=a.m*b.m/Math.sqrt((a.x-b.x)**2+(a.y-b.y)**2+this.soft*this.soft)}}return E}
 momentum(){return this.p.reduce((a,p)=>({x:a.x+p.m*p.vx,y:a.y+p.m*p.vy,m:a.m+p.m}),{x:0,y:0,m:0})}
}
return {Hydro,kernel,gradient}
}
if(typeof module!=="undefined")module.exports=createHydro();
if(typeof window!=="undefined")window.AstraHydro=createHydro();
