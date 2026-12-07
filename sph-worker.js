"use strict";
self.window=self;
importScripts("physics.js?v=0380","fluid.js?v=0380","encounter.js?v=0380","sph-world.js?v=0380","sph-session.js?v=0380");
const handle=self.AstraSPHSession(self.AstraSPHWorld,self.AstraFluid);
self.onmessage=e=>{try{const result=handle(e.data);self.postMessage(result,[result.particles.buffer])}catch(err){self.postMessage({id:e.data.id,ok:false,error:String(err.message||err)})}};
