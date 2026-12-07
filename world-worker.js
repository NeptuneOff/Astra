"use strict";
self.window=self;
importScripts("physics.js?v=0360","climate.js?v=0360","sandbox.js?v=0360","matter.js?v=0360","impacts.js?v=0360","astro.js?v=0360","surface.js?v=0360","dynamics.js?v=0360","planet.js?v=0360","diagnostics.js?v=0360","materials.js?v=0360","particles.js?v=0360","hydro.js?v=0360","coupling.js?v=0360","stellar.js?v=0360","atmosphere.js?v=0360","orbital.js?v=0360","geology.js?v=0360","replay.js?v=0360","accretion.js?v=0360","fluid.js?v=0360","world.js?v=0360");
let world=null,run=null;
self.onmessage=e=>{try{
 const d=e.data;
 if(d.type==="start"){world=self.AstraWorld.create(d.snapshot);run=new self.AstraReplay.Run(world.sim.t,d.days,d.chunk);self.postMessage({type:"ready"});return}
 if(d.type!=="advance"||!world||!run)throw Error("Expérience non initialisée");
 const n=Math.max(1,Math.min(8,Math.trunc(d.calls)||1));for(let i=0;i<n&&!run.finished;i++)run.advance(world.sim,64,world.finish);
 const fluidBuffer=world.state.fluid.pack();self.postMessage({type:"state",snapshot:world.snapshot(true),fluidBuffer,metrics:{energy:world.sim.energy(),groups:world.state.fluid.clusters()},done:run.done,days:run.days,calls:run.calls,finished:run.finished},[fluidBuffer.buffer]);
 }catch(err){self.postMessage({type:"error",message:String(err.message||err)})}};
