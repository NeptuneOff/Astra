"use strict";
// Worker uses the same browser modules as the sandbox, but its engine is isolated.
self.window=self;
importScripts("physics.js?v=0321","climate.js?v=0321","sandbox.js?v=0321","matter.js?v=0321","astro.js?v=0321","dynamics.js?v=0321","diagnostics.js?v=0321","atmosphere.js?v=0321","orbital.js?v=0321","lab.js?v=0321");
self.onmessage=e=>{try{const d=e.data,engine=new self.AstraPhysics.Engine(d.bodies);engine.t=d.t;engine.maxStep=d.maxStep||2;const result=self.AstraLab.predict(engine,d.id,d.days,d.points,d.limit,s=>self.AstraOrbital.attach(s,d.flags));self.postMessage({ok:true,result})}catch(err){self.postMessage({ok:false,error:String(err.message||err)})}};
