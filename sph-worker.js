"use strict";
self.window=self;
importScripts("physics.js?v=0420","fluid.js?v=0420","encounter.js?v=0420","sph-world.js?v=0420","sph-session.js?v=0420","sph-gpu.js?v=0420","sph-accelerated.js?v=0420");
const handle=self.AstraAcceleratedSession(self.AstraSPHWorld,self.AstraFluid,self.AstraSPHGPU,self.AstraSPHSession);
self.onmessage=async e=>{try{const result=await handle(e.data);self.postMessage(result,[result.particles.buffer])}catch(err){self.postMessage({id:e.data.id,ok:false,error:String(err.message||err)})}};
