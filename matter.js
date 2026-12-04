"use strict";
function createMatter(P){
const {G,AU,MS,DAY,body}=P,SI=6.67430e-11,C=299792458;
const materials={iron:7874,rock:3300,water:1000,gas:200};
// Rounded sidereal periods, NASA NSSDCA planetary fact sheet (hours).
const rotationHours={Mercure:1407.6,"Vénus":-5832.5,Terre:23.93447,Lune:655.7,Mars:24.6,Jupiter:9.9,Saturne:10.7,Uranus:-17.2,Neptune:16.1,Soleil:609.12};
function normalize(q){const a={};let sum=0;for(const k of Object.keys(materials)){const v=Number(q[k]??0);if(!Number.isFinite(v)||v<0)throw Error("Composition invalide");a[k]=v;sum+=v}if(!sum)throw Error("Composition vide");for(const k of Object.keys(a))a[k]/=sum;return a}
function init(b){if(b.matter)return b.matter;let q=b.m>.08?{gas:1}:b.m>2e-5?{gas:.87,rock:.08,water:.05}:b.name==="Terre"?{iron:.32,rock:.6798,water:.0002}:b.name==="Lune"?{iron:.02,rock:.98}:{iron:.25,rock:.75};let atm=b.name==="Terre"?5.148e18/MS:b.name==="Vénus"?4.8e20/MS:b.name==="Mars"?2.5e16/MS:0;return b.matter={composition:normalize(q),atmosphere:atm,spin:48*Math.PI/(rotationHours[b.name]||24),angle:0,age:b.name==="Soleil"?4.57e9:0,type:b.m>.08?"star":"body",tidalQ:100,love:.3}}
function density(b){return b.m*MS/(4*Math.PI/3*(b.r*AU)**3)}
function radiusFromComposition(b){const q=init(b).composition;let vol=0;for(const k of Object.keys(materials))vol+=q[k]*b.m*MS/materials[k];return Math.cbrt(vol*3/(4*Math.PI))/AU}
function gravity(b){return SI*b.m*MS/(b.r*AU)**2}
function pressure(b){const m=init(b);return m.atmosphere*MS*gravity(b)/(4*Math.PI*(b.r*AU)**2)}
function roche(satellite,host,fluid=true){return (fluid?2.44:1.26)*host.r*Math.cbrt(density(host)/density(satellite))}
function hill(satellite,host){return Math.hypot(satellite.x-host.x,satellite.y-host.y)*Math.cbrt(satellite.m/(3*host.m))}
function breakUp(b){return 2*Math.PI*Math.sqrt((b.r*AU)**3/(SI*b.m*MS))/3600}
function schwarzschild(b){return 2*SI*b.m*MS/C**2/AU}
function tidalPower(b,p,e){if(!p||!Number.isFinite(e)||e<0||e>=1)return 0;const r=Math.hypot(b.x-p.x,b.y-p.y)*AU,m=p.m*MS,R=b.r*AU,q=init(b),n=Math.sqrt(SI*(p.m+b.m)*MS/r**3);if(r<=R+p.r*AU||q.tidalQ<=0)return 0;return 10.5*q.love/q.tidalQ*SI*m*m*R**5*n*e*e/r**6}
function advance(bodies,days){for(const b of bodies){const q=init(b);q.age+=days/365.25;q.angle=(q.angle+q.spin*days)%(Math.PI*2)}}
function combine(a,b,n){const qa=init(a),qb=init(b),q={};for(const k of Object.keys(materials))q[k]=(qa.composition[k]*a.m+qb.composition[k]*b.m)/n.m;let I1=.4*a.m*a.r*a.r,I2=.4*b.m*b.r*b.r,I=.4*n.m*n.r*n.r,L=I1*qa.spin+I2*qb.spin+a.m*((a.x-n.x)*(a.vy-n.vy)-(a.y-n.y)*(a.vx-n.vx))+b.m*((b.x-n.x)*(b.vy-n.vy)-(b.y-n.y)*(b.vx-n.vx));n.matter={...init(n),composition:normalize(q),atmosphere:Math.min(n.m,qa.atmosphere+qb.atmosphere),spin:L/I,angle:qa.angle,age:Math.max(qa.age,qb.age),type:qa.type==="blackhole"||qb.type==="blackhole"?"blackhole":n.m>.08?"star":"body"};if(n.matter.type==="blackhole")n.r=schwarzschild(n);return n}
function ring(host,count,inner,outer,totalMass,seed=1){if(!Number.isInteger(count)||count<1||count>100||inner<=host.r||outer<=inner||totalMass<=0)throw Error("Anneau invalide");const result=[];for(let i=0;i<count;i++){seed=(seed*1664525+1013904223)>>>0;let a=2*Math.PI*(i+seed/4294967296)/count;seed=(seed*1664525+1013904223)>>>0;let r=Math.sqrt(inner**2+(outer**2-inner**2)*seed/4294967296),m=totalMass/count,v=Math.sqrt(G*(host.m+m)/r),rad=Math.cbrt(3*m*MS/(4*Math.PI*1800))/1000,b=body("Anneau "+(i+1),m,rad,host.x+r*Math.cos(a),host.y+r*Math.sin(a),host.vx-v*Math.sin(a),host.vy+v*Math.cos(a),"#a7a4aa");b.matter={...init(b),composition:normalize({rock:.5,water:.5})};result.push(b)}return result}
return {materials,normalize,init,density,radiusFromComposition,gravity,pressure,roche,hill,breakUp,schwarzschild,tidalPower,advance,combine,ring}
}
if(typeof module!=="undefined")module.exports=createMatter(require("./physics.js"));
if(typeof window!=="undefined")window.AstraMatter=createMatter(window.AstraPhysics);
