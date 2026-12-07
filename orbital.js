"use strict";
function createOrbital(P,M,C,T,D,A,Diag){
 const {G}=P;
 const supported=["fxTides","fxDrag","fxLayered","fxAblation","fxXUV","fxRelativity","fxRadiation","fxComets","fxEscape","fxGW","fxJ2"];
 const defaults={Mercure:5.03e-5,"Vénus":4.46e-6,Terre:1.08262668e-3,Mars:1.96045e-3,Jupiter:.0146966,Saturne:.0162907,Uranus:.00334343,Neptune:.003411,Soleil:2.2e-7,Lune:2.034e-4};
 function config(raw){return Object.fromEntries(supported.map(k=>[k,raw?.[k]===true]))}
 function j2(b){const m=M.init(b);if(m.type==="blackhole")return 0;if(!Number.isFinite(m.j2))m.j2=defaults[b.name]||0;return Math.max(0,Math.min(.2,m.j2))}
 function quadrupole(bodies,acc){let potential=0;for(let i=0;i<bodies.length;i++)for(let j=i+1;j<bodies.length;j++){let a=bodies[i],b=bodies[j],x=b.x-a.x,y=b.y-a.y,r2=x*x+y*y,r=Math.sqrt(r2);if(r<=a.r+b.r)continue;const K=j2(a)*a.r*a.r+j2(b)*b.r*b.r;if(!K)continue;potential-=.5*G*a.m*b.m*K/(r2*r);if(acc){const f=1.5*G*K/(r2*r2*r);acc[i].x+=f*b.m*x;acc[i].y+=f*b.m*y;acc[j].x-=f*a.m*x;acc[j].y-=f*a.m*y}}return potential}
 function attach(engine,getFlags){
  const flags=()=>config(typeof getFlags==="function"?getFlags():getFlags);
  engine.extraAcceleration=(bodies,acc)=>{if(flags().fxJ2)quadrupole(bodies,acc)};
  engine.extraPotential=bodies=>flags().fxJ2?quadrupole(bodies):0;
  engine.atmosphereLimit=h=>{const f=flags();return f.fxDrag||f.fxLayered||f.fxAblation?A.limit(engine.bodies,h,T.primary):h};
  engine.afterStep=(s,dt)=>{const f=flags(),layered=f.fxLayered||f.fxAblation;D.apply(s,dt,{tides:f.fxTides,drag:f.fxDrag&&!layered,relativity:f.fxRelativity,radiation:f.fxRadiation,comets:f.fxComets,escape:f.fxEscape});if(layered||f.fxXUV||f.fxGW){const e=s.energy();for(const b of s.bodies){const p=T.primary(b,s.bodies);if(layered&&p)A.drag(b,p,dt,f.fxAblation);if(f.fxXUV)A.energyLimitedEscape(b,C.flux(b,s.bodies)*.001,dt)}if(f.fxGW)for(let i=0;i<s.bodies.length;i++)for(let j=i+1;j<s.bodies.length;j++){let a=s.bodies[i],b=s.bodies[j];if(M.init(a).type==="blackhole"&&M.init(b).type==="blackhole")Diag.gwKick(a,b,dt)}s.dissipated+=e-s.energy()}};
  return engine
 }
 return {config,attach,j2,quadrupole,supported}
}
if(typeof module!=="undefined")module.exports=createOrbital(require("./physics.js"),require("./matter.js"),require("./climate.js"),require("./sandbox.js"),require("./dynamics.js"),require("./atmosphere.js"),require("./diagnostics.js"));
if(typeof window!=="undefined")window.AstraOrbital=createOrbital(window.AstraPhysics,window.AstraMatter,window.AstraClimate,window.AstraTools,window.AstraDynamics,window.AstraAtmosphere,window.AstraDiagnostics);
