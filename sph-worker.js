"use strict";
self.window=self;
importScripts("physics.js?v=0431","fluid.js?v=0431","encounter.js?v=0431","sph-world.js?v=0431","sph-session.js?v=0431","sph-gpu.js?v=0431","sph-accelerated.js?v=0431");
const handle=self.AstraAcceleratedSession(self.AstraSPHWorld,self.AstraFluid,self.AstraSPHGPU,self.AstraSPHSession);
self.onmessage=async e=>{try{const result=await handle(e.data);self.postMessage(result,[result.particles.buffer])}catch(err){self.postMessage({id:e.data.id,ok:false,error:String(err.message||err)})}};
