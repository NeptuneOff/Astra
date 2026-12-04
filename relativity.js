"use strict";
function createRelativity(){
const PI=Math.PI;
function potential(r,L,photon=false){return (1-2/r)*((photon?0:1)+L*L/(r*r))}
function radialAcceleration(r,L,photon=false){return (photon?0:-1/(r*r))+L*L/(r*r*r)-3*L*L/(r**4)}
function circularL(r,photon=false){if(photon)return 3*Math.sqrt(3);if(r<=3)return null;return r/Math.sqrt(r-3)}
function diskTemperature(mSolar,rateSolarYear,r){if(!(mSolar>0&&rateSolarYear>0&&r>6))return 0;const G=6.67430e-11,C=299792458,M=mSolar*1.98847e30,R=r*G*M/C**2,mdot=rateSolarYear*1.98847e30/(365.25*86400);return Math.pow(3*G*M*mdot/(8*PI*5.670374419e-8*R**3)*(1-Math.sqrt(6/r)),.25)}
class Geodesic{
 constructor(opts={}){this.reset(opts)}
 reset({r=10,L=3.8,vr=0,photon=false}={}){if(![r,L,vr].every(Number.isFinite)||r<=2||r>1e4||Math.abs(L)>1e4)throw Error("Paramètres géodésiques invalides");this.r=r;this.L=L;this.vr=vr;this.photon=!!photon;this.phi=0;this.tau=0;this.coordinateTime=0;this.captured=false;this.E=Math.sqrt(vr*vr+potential(r,L,photon));this.trail=[{x:r,y:0}];return this}
 invariant(){return this.vr*this.vr+potential(this.r,this.L,this.photon)}
 step(max=.05){if(this.captured)return 0;let r=this.r,L=this.L,vr=this.vr,a=radialAcceleration(r,L,this.photon),dt=Math.min(max,.04*r/(Math.abs(vr)+1e-10),.03*Math.sqrt(r/(Math.abs(a)+1e-10)),.05*r*r/(Math.abs(L)+1e-10));dt=Math.max(1e-7,dt);let half=vr+a*dt/2,r1=r+half*dt;if(r1<=2.00001){this.captured=true;this.r=2;return dt}let midpoint=(r+r1)/2;this.phi+=L/(midpoint*midpoint)*dt;this.coordinateTime+=this.E/(1-2/midpoint)*dt;this.vr=half+radialAcceleration(r1,L,this.photon)*dt/2;this.r=r1;this.tau+=dt;this.trail.push({x:r1*Math.cos(this.phi),y:r1*Math.sin(this.phi)});if(this.trail.length>2500)this.trail.shift();return dt}
}
return {potential,radialAcceleration,circularL,diskTemperature,Geodesic}
}
if(typeof module!=="undefined")module.exports=createRelativity();
if(typeof window!=="undefined")window.AstraRelativity=createRelativity();
