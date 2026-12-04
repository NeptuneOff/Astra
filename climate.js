"use strict";
function createClimate(P){
const {AU,MS,DAY}=P, SIGMA=5.670374419e-8, LS=3.828e26, C=299792458;
const presets={Soleil:[5772,0,1,1],A:[5000,0,.4,1],B:[5000,0,.4,1],Mercure:[440,.088,0,1],Vénus:[737,.75,0,.009],Terre:[288,.306,0,.61],Mars:[210,.25,0,.95],Jupiter:[165,.5,0,.9],Saturne:[135,.34,0,.9],Uranus:[76,.3,0,.9],Neptune:[72,.29,0,.9],Lune:[270,.12,0,1]};
function init(b){if(b.climate&&Number.isFinite(b.climate.temp))return b.climate;const q=presets[b.name]||(b.m>.08?[5772,0,Math.pow(b.m,3.5),1]:[200,.3,0,1]);return b.climate={temp:q[0],albedo:q[1],luminosity:q[2],emissivity:q[3],capacity:1e7,internal:0}}
function flux(b,bodies){let f=0;for(const s of bodies){if(s===b)continue;const l=init(s).luminosity;if(l<=0)continue;let r=Math.max(Math.hypot(s.x-b.x,s.y-b.y)*AU,(s.r+b.r)*AU,1);f+=l*LS/(4*Math.PI*r*r)}return f}
function equilibrium(c,f){return Math.pow(Math.max(0,((1-c.albedo)*f/4+c.internal)/(Math.max(.000001,c.emissivity)*SIGMA)+2.725**4),.25)}
function evolve(c,f,seconds){if(seconds<=0||c.luminosity>0)return c.temp;let k=seconds/Math.max(1,c.capacity),q=equilibrium(c,f),a=Math.min(q,c.temp),b=Math.max(q,c.temp),rad=c.emissivity*SIGMA;for(let i=0;i<36;i++){let t=(a+b)/2, residual=t-c.temp+k*rad*(t**4-q**4);if(residual>0)b=t;else a=t}return c.temp=(a+b)/2}
function advance(bodies,days){for(const b of bodies)init(b);for(const b of bodies){const c=init(b);if(c.luminosity===0)evolve(c,flux(b,bodies),days*DAY)}}
function schwarzschild(m){return 2*6.6743e-11*m*MS/(C*C)}
return {init,flux,equilibrium,evolve,advance,schwarzschild,SIGMA,LS}
}
if(typeof module!=="undefined")module.exports=createClimate(require("./physics.js"));
if(typeof window!=="undefined")window.AstraClimate=createClimate(window.AstraPhysics);
