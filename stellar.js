"use strict";
function createStellar(P,M,C,A){
const {AU,MS,DAY}=P,G=6.67430e-11,c=299792458,MU0=4*Math.PI*1e-7,SIG=5.670374419e-8,LS=3.828e26;
function initialize(b){const q=M.init(b);if(q.type!=="star"&&q.type!=="blackhole")return null;if(!b.special)b.special={};const s=b.special;if(!Number.isFinite(s.initialMass))s.initialMass=b.m;if(!Number.isFinite(s.radiated))s.radiated=0;if(!Number.isFinite(s.windLoss))s.windLoss=0;if(!Number.isFinite(s.accretionEnergy))s.accretionEnergy=0;return s}
function eddington(b){return 1.26e31*b.m}
function windRate(b){const m=M.init(b),q=C.init(b),s=b.special;if(m.type!=="star"||["white","neutron","pulsar","magnetar","brown","ejecta"].includes(s?.kind)||s?.phase==="Naine blanche"||s?.phase==="Étoile à neutrons")return 0;const lum=q.luminosity,r=b.r*AU/695700000;if(s?.phase==="Géante"||r>15)return 4e-13*.5*lum*r/Math.max(.08,b.m);return Math.min(1e-4,2e-14*Math.max(0,lum)**1.5/Math.sqrt(Math.max(.08,b.m)))}
function spinDownPower(b,field){const R=b.r*AU,omega=Math.abs(M.init(b).spin)/DAY;return 2*Math.PI/(3*MU0*c**3)*field*field*R**6*omega**4}
function spinDown(b,days){const q=M.init(b),s=b.special;if(!["pulsar","magnetar"].includes(s?.kind)&&s?.phase!=="Étoile à neutrons")return 0;const field=Number.isFinite(s.magneticField)?Math.max(0,s.magneticField):s.kind==="magnetar"?1e10:1e8;const I=.4*b.m*MS*(b.r*AU)**2,w=q.spin/DAY;if(!I||!w||days<=0)return 0;const power=spinDownPower(b,field),K=power/(I*w**4),next=w/Math.sqrt(1+2*K*w*w*days*DAY);q.spin=next*DAY;return .5*I*(w*w-next*next)}
function accumulateCapture(n,small){if(M.init(n).type!=="blackhole")return 0;const s=initialize(n),eff=.057,m=Math.min(small.m,n.m*.5),released=eff*m*MS*c*c;n.m-=eff*m;n.r=M.schwarzschild(n);M.init(n).atmosphere=0;s.accretionEnergy+=released;return released}
function advance(sim,days,options){if(!Number.isFinite(days)||days<=0)return;const dt=days*DAY,years=days/365.25,before=sim.energy();for(const b of sim.bodies){const q=M.init(b),cl=C.init(b);if(q.type!=="star"&&q.type!=="blackhole")continue;const s=initialize(b);
if(q.type==="blackhole"){if(options.accretion){const available=s.accretionEnergy,power=Math.min(eddington(b),available/Math.max(dt,30*DAY)),energy=power*dt;s.accretionEnergy=Math.max(0,available-energy);cl.luminosity=power/LS;s.radiated+=energy}else if(s.accretionEnergy>0)cl.luminosity=0;continue}
if(options.wind){const lost=Math.min(b.m*.01,Math.max(0,windRate(b)*years));b.m-=lost;s.windLoss+=lost}
if(options.fusion&&!s.kind&&(!s.phase||s.phase==="Séquence principale")){const E=Math.max(0,cl.luminosity*LS*dt),loss=Math.min(b.m*.001,E/(MS*c*c));b.m-=loss;s.radiated+=loss*MS*c*c;s.fuelUsed=(s.fuelUsed||0)+loss/.007}
if(options.pulsar){const energy=spinDown(b,days);if(energy>0){s.radiated+=energy;s.spinPower=energy/dt}}
if(q.atmosphere>b.m)q.atmosphere=b.m;
}sim.dissipated+=before-sim.energy()}
function flare(source,bodies,energy){if(!Number.isFinite(energy)||energy<=0)return 0;let deposited=0;for(const b of bodies){if(b===source||M.init(b).type==="blackhole")continue;const dx=b.x-source.x,dy=b.y-source.y,d=Math.max((source.r+b.r)*AU,Math.hypot(dx,dy)*AU);const intercepted=energy*(b.r*AU)**2/(4*d*d),absorbed=intercepted*(1-C.init(b).albedo),area=4*Math.PI*(b.r*AU)**2;C.init(b).temp+=absorbed/(Math.max(1,area)*C.init(b).capacity);deposited+=absorbed}return deposited}
function fusionDiagnostics(b){const q=C.init(b),s=b.special,initial=s?.initialMass||b.m;return {power:q.luminosity*LS,fuelKgPerSecond:q.luminosity*LS/(.007*c*c),consumedSolar:s?.fuelUsed||0,initialMass:initial}}
return {initialize,eddington,windRate,spinDownPower,spinDown,accumulateCapture,advance,flare,fusionDiagnostics}
}
if(typeof module!=="undefined")module.exports=createStellar(require("./physics.js"),require("./matter.js"),require("./climate.js"),require("./astro.js"));
if(typeof window!=="undefined")window.AstraStellar=createStellar(window.AstraPhysics,window.AstraMatter,window.AstraClimate,window.AstraAstro);
