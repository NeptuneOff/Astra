"use strict";
self.window=self;
importScripts("physics.js?v=0321","climate.js?v=0321","sandbox.js?v=0321","matter.js?v=0321","impacts.js?v=0321","astro.js?v=0321","surface.js?v=0321","dynamics.js?v=0321","planet.js?v=0321","diagnostics.js?v=0321","materials.js?v=0321","particles.js?v=0321","hydro.js?v=0321","coupling.js?v=0321","stellar.js?v=0321","atmosphere.js?v=0321","orbital.js?v=0321","geology.js?v=0321","replay.js?v=0321","accretion.js?v=0321","fluid.js?v=0321","world.js?v=0321");
let world=null,run=null;
self.onmessage=e=>{try{
 const d=e.data;
 if(d.type==="start"){world=self.AstraWorld.create(d.snapshot);run=new self.AstraReplay.Run(world.sim.t,d.days,d.chunk);self.postMessage({type:"ready"});return}
 if(d.type!=="advance"||!world||!run)throw Error("Expérience non initialisée");
 const n=Math.max(1,Math.min(8,Math.trunc(d.calls)||1));for(let i=0;i<n&&!run.finished;i++)run.advance(world.sim,64,world.finish);
 self.postMessage({type:"state",snapshot:world.snapshot(),done:run.done,days:run.days,calls:run.calls,finished:run.finished});
 }catch(err){self.postMessage({type:"error",message:String(err.message||err)})}};
