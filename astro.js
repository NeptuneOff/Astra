"use strict";
function createAstro(P){
const {G,AU,MS,DAY,body,Engine}=P, L=3.828e26,SIGMA=5.670374419e-8,SB=1.380649e-23,C=299792458;
function starTrack(m,age){const mass=Math.max(.08,m),life=1e10*mass**-2.5,f=age/life,lum=mass<.43?.23*mass**2.3:mass<2?mass**4:mass<55?1.4*mass**3.5:32000*mass;let phase=f<1?"Séquence principale":f<1.12?"Géante":mass<8?"Naine blanche":mass<20?"Étoile à neutrons":"Trou noir";let radius=mass**.8,ls=lum*(1+.4*Math.min(1,f));if(phase==="Géante"){radius*=30;ls*=100}if(phase==="Naine blanche"){radius=.012;ls=.001*Math.exp(-Math.max(0,age-1.12*life)/1e9)}if(phase==="Étoile à neutrons"){radius=12/695700;ls=.00001}if(phase==="Trou noir"){radius=2.953*mass/695700;ls=0}return {phase,life,radius,luminosity:ls,temp:ls>0?Math.pow(ls*L/(4*Math.PI*(radius*695700000)**2*SIGMA),.25):0}}
function laser(b,power,seconds,eff=.5){if(!b.climate||power<0||seconds<0||eff<0||eff>1||!Number.isFinite(power*seconds))return 0;const energy=power*seconds*eff,area=4*Math.PI*(b.r*AU)**2;b.climate.temp+=energy/(area*b.climate.capacity);return energy}
function radiationAcceleration(b,star,luminosity,reflectivity=0){const dx=b.x-star.x,dy=b.y-star.y,r=Math.hypot(dx,dy);if(!r||luminosity<=0)return {x:0,y:0};const power=luminosity*L/(4*Math.PI*(r*AU)**2)*Math.PI*(b.r*AU)**2,a=power*(1+reflectivity)/(C*b.m*MS)*DAY**2/AU;return {x:a*dx/r,y:a*dy/r}}
function cometRate(b,flux,albedo=.04){return Math.max(0,(1-albedo)*flux*Math.PI*(b.r*AU)**2/2.83e6)}
function rng(seed){let state=seed>>>0;return ()=>{state=(state*1664525+1013904223)>>>0;return state/4294967296}}
function generate(kind,seed=1,count=12){const random=rng(seed),b=[];count=Math.max(2,Math.min(90,Math.trunc(count)));if(kind==="galaxy"){const host=body("Centre galactique",4e6,2.953*4e6,0,0,0,0,"#414b63");host.matter={composition:{iron:0,rock:0,water:0,gas:1},atmosphere:0,spin:0,angle:0,age:0,type:"blackhole",tidalQ:100,love:.3};host.climate={temp:2.725,albedo:0,luminosity:0,emissivity:1,capacity:1e7,internal:0};b.push(host);for(let i=0;i<count;i++){const r=2000+random()*100000,a=random()*Math.PI*2,m=.2+random()*2,v=Math.sqrt(G*host.m/r);b.push(body("Étoile "+(i+1),m,695700*m**.8,r*Math.cos(a),r*Math.sin(a),-v*Math.sin(a),v*Math.cos(a),"#f2c99a"))}}
else{let m=.7+random()*.7,s=body("Étoile",m,695700*m**.8,0,0,0,0,"#ffd89c");b.push(s);let r=.15;for(let i=0;i<Math.min(count,20);i++){r*=1.5+random()*.45;const a=random()*Math.PI*2,mass=(.1+random()*5)*3e-6,density=2500+random()*4000,rad=Math.cbrt(3*mass*MS/(4*Math.PI*density))/1000,v=Math.sqrt(G*(s.m+mass)/r);b.push(body("Planète "+(i+1),mass,rad,r*Math.cos(a),r*Math.sin(a),-v*Math.sin(a),v*Math.cos(a),["#85b9d1","#bb9879","#92c5a6","#be8799"][i%4]))}}
let e=new Engine(b);e.recenter();return e}
return {starTrack,laser,radiationAcceleration,cometRate,generate}
}
if(typeof module!=="undefined")module.exports=createAstro(require("./physics.js"));
if(typeof window!=="undefined")window.AstraAstro=createAstro(window.AstraPhysics);
