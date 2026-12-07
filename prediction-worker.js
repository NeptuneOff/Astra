"use strict";
// Worker uses the same browser modules as the sandbox, but its engine is isolated.
self.window=self;
importScripts("physics.js","climate.js","sandbox.js","matter.js","astro.js","dynamics.js","diagnostics.js","atmosphere.js","orbital.js","lab.js");
self.onmessage=e=>{try{const d=e.data,engine=new self.AstraPhysics.Engine(d.bodies);engine.t=d.t;engine.maxStep=d.maxStep||2;const result=self.AstraLab.predict(engine,d.id,d.days,d.points,d.limit,s=>self.AstraOrbital.attach(s,d.flags));self.postMessage({ok:true,result})}catch(err){self.postMessage({ok:false,error:String(err.message||err)})}};
