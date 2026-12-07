"use strict";
self.window=self;
importScripts("physics.js","climate.js","sandbox.js","matter.js","impacts.js","astro.js","surface.js","dynamics.js","planet.js","diagnostics.js","materials.js","particles.js","hydro.js","coupling.js","stellar.js","atmosphere.js","orbital.js","geology.js","accretion.js","fluid.js","world.js");
self.onmessage=e=>{const d=e.data;try{if(!Number.isFinite(d.days)||d.days<=0||!Number.isInteger(d.budget)||d.budget<1||d.budget>400)throw Error("Pas interactif invalide");const w=self.AstraWorld.create(d.snapshot),a=w.sim.advance(d.days,d.budget);w.finish(a.advanced);self.postMessage({id:d.id,ok:true,advance:a,snapshot:w.snapshot()})}catch(err){self.postMessage({id:d.id,ok:false,error:String(err.message||err)})}};
