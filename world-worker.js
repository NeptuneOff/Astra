"use strict";
self.window=self;
importScripts("physics.js","climate.js","sandbox.js","matter.js","impacts.js","astro.js","surface.js","dynamics.js","planet.js","diagnostics.js","materials.js","particles.js","hydro.js","coupling.js","stellar.js","atmosphere.js","orbital.js","geology.js","replay.js","accretion.js","fluid.js","world.js");
let world=null,run=null;
self.onmessage=e=>{try{
 const d=e.data;
 if(d.type==="start"){world=self.AstraWorld.create(d.snapshot);run=new self.AstraReplay.Run(world.sim.t,d.days,d.chunk);self.postMessage({type:"ready"});return}
 if(d.type!=="advance"||!world||!run)throw Error("Expérience non initialisée");
 const n=Math.max(1,Math.min(8,Math.trunc(d.calls)||1));for(let i=0;i<n&&!run.finished;i++)run.advance(world.sim,64,world.finish);
 self.postMessage({type:"state",snapshot:world.snapshot(),done:run.done,days:run.days,calls:run.calls,finished:run.finished});
 }catch(err){self.postMessage({type:"error",message:String(err.message||err)})}};
