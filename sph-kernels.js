"use strict";
// Embedded reproducible WASM artifact. Source and build command: tools/sph-hydro.c.
(function(){
 const BINARY="AGFzbQEAAAABNwNgEH9/f39/f39/f39/f39/f38AYBF/f39/f39/f39/f39/f39/fwBgDH9/f39/f39/f39/fwADBQQAAQACBQMBAAIGDwJ/AUGAiAQLfwBBgIgECwdCBQZtZW1vcnkCAAxoeWRyb19zY2FsYXIAAApoeWRyb19zaW1kAAILc2hlYXJfcGFpcnMAAwtfX2hlYXBfYmFzZQMBCvgIBCoAQQAgACABIAIgAyAEIAUgBiAHIAggCSAKIAsgDCANIA4gDxCBgICAAAuIBQsBewF/AXwBfwF8AXsCfAF/AXwCfwF8AkAgAUUNAANAAkAgA0EQaisDAEQAAAAAAAAAAGENACAD/QADACERIAcgAkEEaigCAEEDdCISaisDACETIAYgAigCAEEDdCIUaisDACEVAkACQCAARQ0AIBEgFf0UIAcgFGorAwD9IgEgBiASav0KAwAgE/0iAf3xAf3yASIW/SEAIBb9IQGgIRMMAQsgEf0hACAVIAYgEmorAwChoiAR/SEBIAcgFGorAwAgE6GioCETC0QAAAAAAAAAACEVAkAgE0QAAAAAAAAAAGNFDQAgDSAUaisDACANIBJqKwMAoCAEQQhqKwMAIBOiIhUgFSAVoKIgFSAIIBRqKwMAIhcgCCASaisDACIYIBcgGGQbIAwgFGorAwAiFyAMIBJqKwMAIhggFyAYZBugn6KhIAkgFGorAwAgCSASaisDAKBEAAAAAAAA4D+io0QAAAAAAADgP6KiIRULIAogEmorAwAhFyAKIBRqKwMAIRggECAUaiIZIBkrAwAgBSASaiIZKwMAIBMgBCsDACIaIBUgCyAUaisDACALIBJqKwMAoKCiRAAAAAAAAOA/oqIiE6KgOQMAIBAgEmoiGyAbKwMAIAUgFGoiGysDACAToqA5AwAgDiAUaiIcIBwrAwAgEf0hACIdIBogFSAYIBegoJqiIhMgGSsDAKKioDkDACAPIBRqIhQgFCsDACAR/SEBIhUgEyAZKwMAoqKgOQMAIA4gEmoiFCAUKwMAIB0gEyAbKwMAoqKhOQMAIA8gEmoiEiASKwMAIBUgEyAbKwMAoqKhOQMACyADQSBqIQMgBEEQaiEEIAJBCGohAiABQX9qIgENAAsLCyoAQQEgACABIAIgAyAEIAUgBiAHIAggCSAKIAsgDCANIA4gDxCBgICAAAuVAwQBfAN/B3wCfwJAIABFDQADQAJAIAJBEGorAwAiDEQAAAAAAAAAAGENACAIIAEoAgBBA3QiDWoiDiAOKwMAIAQgAUEEaigCAEEDdCIOaiIPKwMAIAMrAwAiECACKwMAIhEgBSAOaisDACAFIA1qKwMAoSISoiACQQhqKwMAIhMgBiAOaisDACAGIA1qKwMAoSIUoqAiFaIiFqKgOQMAIAggDmoiFyAXKwMAIAQgDWoiFysDACAWoqA5AwAgCSANaiIYIBgrAwAgECARIBSiIBMgEqKhoiIQIA8rAwCioDkDACAJIA5qIg8gDysDACAQIBcrAwCioDkDACALRQ0AIAogDWoiDyAPKwMAIhBEAAAAAAAAAAAgFSAMoyIMIAxEAAAAAAAAAABjG0QAAAAAAAD4P6IgByANaisDACAHIA5qKwMAoEQAAAAAAADgP6KgIgwgECAMZBs5AwAgCiAOaiINIA0rAwAiECAMIBAgDGQbOQMACyACQSBqIQIgA0EQaiEDIAFBCGohASAAQX9qIgANAAsLCw==";
 let module;
 function createHydro(){
  if(typeof WebAssembly==="undefined")throw Error("WebAssembly unavailable");
  if(!module){const bytes=typeof Buffer!=="undefined"?Uint8Array.from(Buffer.from(BINARY,"base64")):Uint8Array.from(atob(BINARY),s=>s.charCodeAt(0));module=new WebAssembly.Module(bytes)}
  const {memory,__heap_base,hydro_scalar,hydro_simd,shear_pairs}=new WebAssembly.Instance(module).exports;
  let cached=null,key="";
  function workspace(c,p,velocity=null){
   const n=p.length,count=c.count;if(!c.indices||!c.neighbours||!c.kernels||c.indices.length!==2*count||c.neighbours.length!==4*count||c.kernels.length!==2*count)throw Error("Invalid cached pair layout");
   let cursor=Number(__heap_base.value),offsets=[];
   function reserve(bytes){cursor=Math.ceil(cursor/8)*8;const ptr=cursor;cursor+=bytes;return ptr}
   const pi=reserve(count*8),pg=reserve(count*32),pk=reserve(count*16);
   for(let j=0;j<12;j++)offsets.push(reserve(n*8));
   const pages=Math.ceil(cursor/65536);if(pages>memory.buffer.byteLength/65536)memory.grow(pages-memory.buffer.byteLength/65536);
   const nextKey=n+":"+count,views=offsets.map(ptr=>new Float64Array(memory.buffer,ptr,n)),[m,vx,vy,cs]=views;
   // Mass belongs to the immutable geometry epoch, like the pair arrays.
   // Velocity and sound coefficient must be refreshed even without drift.
   if(cached!==c||key!==nextKey){new Uint32Array(memory.buffer,pi,count*2).set(c.indices);new Float64Array(memory.buffer,pg,count*4).set(c.neighbours);new Float64Array(memory.buffer,pk,count*2).set(c.kernels);m.set(c.columns.m);cached=c;key=nextKey}
   if(velocity){if(velocity.vx.length!==n||velocity.vy.length!==n||velocity.cs.length!==n)throw Error("Invalid velocity columns");vx.set(velocity.vx);vy.set(velocity.vy);cs.set(velocity.cs)}
   else for(let i=0;i<n;i++){const q=p[i];vx[i]=q[3];vy[i]=q[4];cs[i]=q[8]}
   return {count,pi,pg,pk,offsets,views}
  }
  function run(c,p,pressure,tp,ts,lim,ax,ay,du,mode="simd",velocity=null){
   const {count,pi,pg,pk,offsets,views}=workspace(c,p,velocity),[m,vx,vy,cs,rho,pr,tpr,tsr,l,axr,ayr,dur]=views;
   rho.set(c.rho);pr.set(pressure);tpr.set(tp);tsr.set(ts);l.set(lim);axr.set(ax);ayr.set(ay);dur.set(du);
   (mode==="scalar"?hydro_scalar:hydro_simd)(count,pi,pg,pk,...offsets);
   // Commit outputs only after validation, allowing exact JS fallback on error.
   if(!axr.every(Number.isFinite)||!ayr.every(Number.isFinite)||!dur.every(Number.isFinite))throw Error("Nonfinite WebAssembly hydro result");
   ax.set(axr);ay.set(ayr);du.set(dur);
  }
  function shear(c,p,sound,signal,div,curl,velocity=null){
   const {count,pi,pg,pk,offsets,views}=workspace(c,p,velocity),[m,vx,vy,s,d,z,w]=views;
   d.set(div);z.set(curl);if(signal){s.set(sound);w.set(signal)}
   shear_pairs(count,pi,pg,pk,...offsets.slice(0,7),signal?1:0);
   if(!d.every(Number.isFinite)||!z.every(Number.isFinite)||(signal&&!w.every(Number.isFinite)))throw Error("Nonfinite WebAssembly shear result");
   div.set(d);curl.set(z);if(signal)signal.set(w)
  }
  return {run,shear};
 }
 const GRAVITY_BINARY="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";
 let gravityModule;
 function createGravity(){
  if(typeof WebAssembly==="undefined")throw Error("WebAssembly unavailable");
  if(!gravityModule){const bytes=typeof Buffer!=="undefined"?Uint8Array.from(Buffer.from(GRAVITY_BINARY,"base64")):Uint8Array.from(atob(GRAVITY_BINARY),s=>s.charCodeAt(0));gravityModule=new WebAssembly.Module(bytes)}
  const {memory,__heap_base,gravity_flat}=new WebAssembly.Instance(gravityModule).exports;
  function run(root,columns,ax,ay,G,theta,commitNodes=true){
   const n=columns.m.length,used=root.used;if(n>65536||!used||root.particleIds.length!==n)throw Error("Invalid flat gravity layout or 32-bit counter capacity");
   let cursor=Number(__heap_base.value),off=[];
   const arr=[root.particleIds,root.data.subarray(0,used*12),root.ranges.subarray(0,used*2),root.children.subarray(0,used*4),root.degree.subarray(0,used),columns.m,columns.x,columns.y,columns.h,ax,ay,new Float64Array(3)];
   for(const a of arr){cursor=Math.ceil(cursor/8)*8;off.push(cursor);cursor+=a.byteLength}
   const pages=Math.ceil(cursor/65536);if(pages>memory.buffer.byteLength/65536)memory.grow(pages-memory.buffer.byteLength/65536);
   const views=arr.map((a,i)=>new a.constructor(memory.buffer,off[i],a.length));for(let i=0;i<arr.length;i++)views[i].set(arr[i]);
   gravity_flat(used,...off,G,theta,1);
   const [E,exact,approx]=views[11];if(!Number.isFinite(E)||!Number.isSafeInteger(exact)||!Number.isSafeInteger(approx)||exact<0||approx<0||!views[9].every(Number.isFinite)||!views[10].every(Number.isFinite))throw Error("Nonfinite WebAssembly gravity result");
   ax.set(views[9]);ay.set(views[10]);if(commitNodes)root.data.set(views[1]);return {E,exact,approx}
  }
  return {run}
 }
 const api={createHydro,createGravity};if(typeof exports!=="undefined")Object.assign(exports,api);if(typeof window!=="undefined")window.AstraSPHKernels=api;
})();
