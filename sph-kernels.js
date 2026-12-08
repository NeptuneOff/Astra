"use strict";
// Embedded reproducible WASM artifact. Source and build command: tools/sph-hydro.c.
(function(){
 const BINARY="AGFzbQEAAAABKAJgEH9/f39/f39/f39/f39/f38AYBF/f39/f39/f39/f39/f39/fwADBAMAAQAFAwEAAgYPAn8BQYCIBAt/AEGAiAQLBzQEBm1lbW9yeQIADGh5ZHJvX3NjYWxhcgAACmh5ZHJvX3NpbWQAAgtfX2hlYXBfYmFzZQMBCuEFAyoAQQAgACABIAIgAyAEIAUgBiAHIAggCSAKIAsgDCANIA4gDxCBgICAAAuIBQsBewF/AXwBfwF8AXsCfAF/AXwCfwF8AkAgAUUNAANAAkAgA0EQaisDAEQAAAAAAAAAAGENACAD/QADACERIAcgAkEEaigCAEEDdCISaisDACETIAYgAigCAEEDdCIUaisDACEVAkACQCAARQ0AIBEgFf0UIAcgFGorAwD9IgEgBiASav0KAwAgE/0iAf3xAf3yASIW/SEAIBb9IQGgIRMMAQsgEf0hACAVIAYgEmorAwChoiAR/SEBIAcgFGorAwAgE6GioCETC0QAAAAAAAAAACEVAkAgE0QAAAAAAAAAAGNFDQAgDSAUaisDACANIBJqKwMAoCAEQQhqKwMAIBOiIhUgFSAVoKIgFSAIIBRqKwMAIhcgCCASaisDACIYIBcgGGQbIAwgFGorAwAiFyAMIBJqKwMAIhggFyAYZBugn6KhIAkgFGorAwAgCSASaisDAKBEAAAAAAAA4D+io0QAAAAAAADgP6KiIRULIAogEmorAwAhFyAKIBRqKwMAIRggECAUaiIZIBkrAwAgBSASaiIZKwMAIBMgBCsDACIaIBUgCyAUaisDACALIBJqKwMAoKCiRAAAAAAAAOA/oqIiE6KgOQMAIBAgEmoiGyAbKwMAIAUgFGoiGysDACAToqA5AwAgDiAUaiIcIBwrAwAgEf0hACIdIBogFSAYIBegoJqiIhMgGSsDAKKioDkDACAPIBRqIhQgFCsDACAR/SEBIhUgEyAZKwMAoqKgOQMAIA4gEmoiFCAUKwMAIB0gEyAbKwMAoqKhOQMAIA8gEmoiEiASKwMAIBUgEyAbKwMAoqKhOQMACyADQSBqIQMgBEEQaiEEIAJBCGohAiABQX9qIgENAAsLCyoAQQEgACABIAIgAyAEIAUgBiAHIAggCSAKIAsgDCANIA4gDxCBgICAAAs=";
 let module;
 function createHydro(){
  if(typeof WebAssembly==="undefined")throw Error("WebAssembly unavailable");
  if(!module){const bytes=typeof Buffer!=="undefined"?Uint8Array.from(Buffer.from(BINARY,"base64")):Uint8Array.from(atob(BINARY),s=>s.charCodeAt(0));module=new WebAssembly.Module(bytes)}
  const {memory,__heap_base,hydro_scalar,hydro_simd}=new WebAssembly.Instance(module).exports;
  let cached=null,key="";
  function run(c,p,pressure,tp,ts,lim,ax,ay,du,mode="simd"){
   const n=p.length,count=c.count;if(!c.indices||!c.neighbours||!c.kernels||c.indices.length!==2*count||c.neighbours.length!==4*count||c.kernels.length!==2*count)throw Error("Invalid cached pair layout");
   let cursor=Number(__heap_base.value),offsets=[];
   function reserve(bytes){cursor=Math.ceil(cursor/8)*8;const ptr=cursor;cursor+=bytes;return ptr}
   const pi=reserve(count*8),pg=reserve(count*32),pk=reserve(count*16);
   for(let j=0;j<12;j++)offsets.push(reserve(n*8));
   const pages=Math.ceil(cursor/65536);if(pages>memory.buffer.byteLength/65536)memory.grow(pages-memory.buffer.byteLength/65536);
   const nextKey=n+":"+count;
   if(cached!==c||key!==nextKey){new Uint32Array(memory.buffer,pi,count*2).set(c.indices);new Float64Array(memory.buffer,pg,count*4).set(c.neighbours);new Float64Array(memory.buffer,pk,count*2).set(c.kernels);cached=c;key=nextKey}
   const [m,vx,vy,cs,rho,pr,tpr,tsr,l,axr,ayr,dur]=offsets.map(ptr=>new Float64Array(memory.buffer,ptr,n));
   m.set(c.columns.m);rho.set(c.rho);pr.set(pressure);tpr.set(tp);tsr.set(ts);l.set(lim);axr.set(ax);ayr.set(ay);dur.set(du);
   for(let i=0;i<n;i++){const q=p[i];vx[i]=q[3];vy[i]=q[4];cs[i]=q[8]}
   (mode==="scalar"?hydro_scalar:hydro_simd)(count,pi,pg,pk,...offsets);
   // Commit outputs only after validation, allowing exact JS fallback on error.
   if(!axr.every(Number.isFinite)||!ayr.every(Number.isFinite)||!dur.every(Number.isFinite))throw Error("Nonfinite WebAssembly hydro result");
   ax.set(axr);ay.set(ayr);du.set(dur);
  }
  return {run};
 }
 const api={createHydro};if(typeof exports!=="undefined")Object.assign(exports,api);if(typeof window!=="undefined")window.AstraSPHKernels=api;
})();
