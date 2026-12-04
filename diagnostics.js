"use strict";
function createDiagnostics(P,M,C,T){
const {G,AU,MS,DAY}=P,C0=299792458,c=C0*DAY/AU;
function resonance(a,b,tolerance=.025){if(!Number.isFinite(a)||!Number.isFinite(b)||a<=0||b<=0)return null;const ratio=Math.max(a,b)/Math.min(a,b);let best=null;for(let p=1;p<=12;p++)for(let q=1;q<=8;q++){if(p<q)continue;const error=Math.abs(ratio-p/q)/ratio;if(!best||error<best.error-1e-10||(Math.abs(error-best.error)<1e-10&&p+q<best.p+best.q))best={p,q,error,ratio}}return {...best,near:best.error<=tolerance}}
function field(bodies,x,y){let ax=0,ay=0,potential=0;for(const b of bodies){const dx=b.x-x,dy=b.y-y,r=Math.hypot(dx,dy);if(!r)continue;const rr=Math.max(r,b.r),fac=r<b.r?G*b.m/rr**3:G*b.m/r**3;ax+=fac*dx;ay+=fac*dy;potential-=r<b.r?G*b.m*(3*rr*rr-r*r)/(2*rr**3):G*b.m/r}return {x:ax,y:ay,potential}}
function lens(m,lensDistance,sourceDistance,impact){if(m<=0||lensDistance<=0||sourceDistance<=lensDistance||impact<=0)return null;const rad=Math.sqrt(4*G*m/c**2*(sourceDistance-lensDistance)/(sourceDistance*lensDistance));return {einstein:rad,deflection:4*G*m/(c*c*impact),arcsec:rad*206264.806}}
function lensImages(m,dl,ds,beta){const q=lens(m,dl,ds,1);if(!q||!Number.isFinite(beta))return null;const t=q.einstein,u=Math.abs(beta)/t,d=Math.hypot(beta,2*t),plus=(beta+d)/2,minus=(beta-d)/2,magnification=u===0?Infinity:(u*u+2)/(u*Math.sqrt(u*u+4));return {einstein:t,plus,minus,magnification,ring:u<1e-8}}
function flattening(b){const q=M.init(b),v=q.spin*q.spin*b.r**3/(G*b.m);return Math.max(0,Math.min(.4,1.25*v))}
function radiationGW(a,b){if(!a||!b||a===b)return null;const x=b.x-a.x,y=b.y-a.y,r=Math.hypot(x,y),m=a.m+b.m;if(!r||r<20*G*m/c**2)return null;const power=32/5*G**4*a.m*a.m*b.m*b.m*m/(c**5*r**5),time=5/256*c**5*r**4/(G**3*a.m*b.m*m);return {power:power*MS*AU**2/DAY**3,mergerDays:time,powerInternal:power}}
function gwKick(a,b,h){const q=radiationGW(a,b);if(!q)return 0;let x=b.x-a.x,y=b.y-a.y,r=Math.hypot(x,y),vx=b.vx-a.vx,vy=b.vy-a.vy,v2=vx*vx+vy*vy,mu=a.m*b.m/(a.m+b.m),vc2=G*(a.m+b.m)/r; if(v2===0||Math.abs(v2/vc2-1)>.25||Math.abs(x*vx+y*vy)/(r*Math.sqrt(v2))>.2)return 0;const energy=.5*mu*v2,loss=Math.min(energy*.02,q.powerInternal*h),f=1-Math.sqrt(Math.max(0,1-loss/energy));b.vx-=vx*f*a.m/(a.m+b.m);b.vy-=vy*f*a.m/(a.m+b.m);a.vx+=vx*f*b.m/(a.m+b.m);a.vy+=vy*f*b.m/(a.m+b.m);return loss}
function starPoints(bodies){return bodies.filter(b=>C.init(b).luminosity>0&&C.init(b).temp>0).map(b=>({id:b.id,name:b.name,temperature:C.init(b).temp,luminosity:C.init(b).luminosity,color:b.color}))}
return {resonance,field,lens,lensImages,flattening,radiationGW,gwKick,starPoints}
}
if(typeof module!=="undefined")module.exports=createDiagnostics(require("./physics.js"),require("./matter.js"),require("./climate.js"),require("./sandbox.js"));
if(typeof window!=="undefined")window.AstraDiagnostics=createDiagnostics(window.AstraPhysics,window.AstraMatter,window.AstraClimate,window.AstraTools);
