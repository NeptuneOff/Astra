"use strict";
// Worker uses the same browser modules as the sandbox, but its engine is isolated.
self.window=self;
importScripts("physics.js?v=0350","climate.js?v=0350","sandbox.js?v=0350","matter.js?v=0350","astro.js?v=0350","dynamics.js?v=0350","diagnostics.js?v=0350","atmosphere.js?v=0350","orbital.js?v=0350","lab.js?v=0350");
self.onmessage=e=>{try{const d=e.data,engine=new self.AstraPhysics.Engine(d.bodies);engine.t=d.t;engine.maxStep=d.maxStep||2;const result=self.AstraLab.predict(engine,d.id,d.days,d.points,d.limit,s=>self.AstraOrbital.attach(s,d.flags));self.postMessage({ok:true,result})}catch(err){self.postMessage({ok:false,error:String(err.message||err)})}};
