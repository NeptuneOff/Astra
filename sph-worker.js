"use strict";
self.window=self;
importScripts("physics.js?v=0370","fluid.js?v=0370","encounter.js?v=0370","sph-world.js?v=0370","sph-session.js?v=0370");
const handle=self.AstraSPHSession(self.AstraSPHWorld,self.AstraFluid);
self.onmessage=e=>{try{const result=handle(e.data);self.postMessage(result,[result.particles.buffer])}catch(err){self.postMessage({id:e.data.id,ok:false,error:String(err.message||err)})}};
