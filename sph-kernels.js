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
   const n=columns.m.length,used=root.used;if(n>131072||!used||root.particleIds.length!==n)throw Error("Invalid flat gravity layout or capacity");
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
