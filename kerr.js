"use strict";
function createKerr(){
 const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
 function horizon(a){return 1+Math.sqrt(1-a*a)}
 function isco(a,s=1){const z1=1+Math.cbrt(1-a*a)*(Math.cbrt(1+a)+Math.cbrt(1-a)),z2=Math.sqrt(3*a*a+z1*z1);return 3+z2-Math.sign(a*s)*Math.sqrt((3-z1)*(3+z1+2*z2))}
 function photonRadius(a,s=1){return 2*(1+Math.cos(2/3*Math.acos(clamp(-s*a,-1,1))))}
 function circular(r,a,s=1,photon=false){if(photon){r=photonRadius(a,s);return {r,E:1,L:a+s*r**1.5}}const den=r**1.5-3*Math.sqrt(r)+2*s*a;if(r<=horizon(a)||den<=0)return null;const d=r**.75*Math.sqrt(den);return {r,E:(r**1.5-2*Math.sqrt(r)+s*a)/d,L:s*(r*r-2*s*a*Math.sqrt(r)+a*a)/d}}
 function radial(r,a,E,L,eps){return E*E-eps+2*eps/r+(a*a*(E*E-eps)-L*L)/(r*r)+2*(L-a*E)**2/r**3}
 function accel(r,a,E,L,eps){return -eps/r**2-(a*a*(E*E-eps)-L*L)/r**3-3*(L-a*E)**2/r**4}
 function energy(r,a,L,vr,eps){const A=1+a*a/r**2+2*a*a/r**3,B=-4*a*L/r**3,C=-eps+2*eps/r-(L*L+a*a*eps)/r**2+2*L*L/r**3-vr*vr,D=B*B-4*A*C;if(D<0)return NaN;return (-B+Math.sqrt(D))/(2*A)}
 function rates(r,a,E,L){const D=r*r-2*r+a*a,P=E*(r*r+a*a)-a*L;return {phi:(L-a*E+a*P/D)/r**2,time:(a*(L-a*E)+(r*r+a*a)*P/D)/r**2}}
 class Geodesic{
 constructor(opts={}){this.reset(opts)}
 reset({r=10,a=.7,L=3.8,vr=0,photon=false}={}){if(![r,a,L,vr].every(Number.isFinite)||Math.abs(a)>.998||r<=horizon(a)+1e-5||r>1e4||Math.abs(L)>1e4||Math.abs(vr)>100)throw Error("Paramètres Kerr invalides");const eps=photon?0:1,E=energy(r,a,L,vr,eps);if(!Number.isFinite(E)||E<=0||rates(r,a,E,L).time<=0)throw Error("Géodésique future non admissible");Object.assign(this,{r,a,L,vr,photon,eps,E,phi:0,tau:0,coordinateTime:0,captured:false,trail:[{x:r,y:0}]});return this}
 residual(){return this.vr*this.vr-radial(this.r,this.a,this.E,this.L,this.eps)}
 step(max=.035){if(this.captured)return 0;const {r,a,E,L,eps,vr}=this,ac=accel(r,a,E,L,eps),rh=horizon(a),pr=rates(r,a,E,L);const dt=Math.max(1e-8,Math.min(max,.025*r/(Math.abs(vr)+1e-10),.02*Math.sqrt(r/(Math.abs(ac)+1e-10)),.035/(Math.abs(pr.phi)+1e-10),.2*(r-rh)/(Math.abs(vr)+1e-10)));const half=vr+ac*dt/2,r1=r+half*dt;if(r1<=rh+1e-4){this.r=rh;this.captured=true;return dt}const q=rates((r+r1)/2,a,E,L);this.phi+=q.phi*dt;this.coordinateTime+=q.time*dt;this.vr=half+accel(r1,a,E,L,eps)*dt/2;this.r=r1;this.tau+=dt;this.trail.push({x:r1*Math.cos(this.phi),y:r1*Math.sin(this.phi)});if(this.trail.length>2500)this.trail.shift();return dt}
 }
 return {horizon,isco,photonRadius,circular,radial,accel,energy,rates,Geodesic}
}
if(typeof module!=="undefined")module.exports=createKerr();
if(typeof window!=="undefined")window.AstraKerr=createKerr();
