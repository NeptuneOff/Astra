"use strict";
// Node experimental runner, no browser or production integration.
const fs=require("node:fs"),path=require("node:path");
function createQuadrupole(binary=path.join(__dirname,"sph-quadrupole.wasm")){
 const {memory,__heap_base,quadrupole_flat}=new WebAssembly.Instance(new WebAssembly.Module(fs.readFileSync(binary))).exports;
 const stats=new Float64Array(3);
 function run(root,columns,ax,ay,G,theta=.45){
  if(!root)return {E:0,exact:0,approx:0};const n=columns.m.length,used=root.used,force=ax!==null;
  if(n>131072||!Number.isFinite(theta)||theta<0||(ax===null)!==(ay===null)||root.particleIds.length!==n||[columns.x,columns.y,columns.h].some(a=>a.length!==n)||(force&&(ax.length!==n||ay.length!==n)))throw Error("Invalid quadrupole layout");
  let cursor=Number(__heap_base.value),off=[];
  const arr=[root.particleIds,root.data.subarray(0,used*12),root.ranges.subarray(0,used*2),root.children.subarray(0,used*4),root.degree.subarray(0,used),columns.m,columns.x,columns.y,columns.h,ax||new Float64Array(0),ay||new Float64Array(0),stats];
  const reserve=bytes=>{cursor=Math.ceil(cursor/8)*8;const ptr=cursor;cursor+=bytes;return ptr};
  for(const a of arr)off.push(reserve(a.byteLength));const cov=reserve(used*3*8),local=reserve(force?used*5*8:0),pages=Math.ceil(cursor/65536);
  if(pages>memory.buffer.byteLength/65536)memory.grow(pages-memory.buffer.byteLength/65536);
  const views=arr.map((a,i)=>new a.constructor(memory.buffer,off[i],a.length));for(let i=0;i<arr.length;i++)views[i].set(arr[i]);
  quadrupole_flat(used,...off,cov,local,G,theta,Number(force));
  const [E,exact,approx]=views[11];if(!Number.isFinite(E)||!Number.isSafeInteger(exact)||!Number.isSafeInteger(approx)||exact<0||approx<0||!views[9].every(Number.isFinite)||!views[10].every(Number.isFinite))throw Error("Nonfinite compiled quadrupole");
  if(force){ax.set(views[9]);ay.set(views[10])}return {E,exact,approx}
 }
 return {run}
}
module.exports={createQuadrupole};
