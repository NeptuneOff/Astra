"use strict";
// Experimental Node multicore hydrodynamics. Not wired into live SPH.
// Each particle owns its output. Its adjacency preserves global pair order.
const {Worker,isMainThread,parentPort,workerData}=require("node:worker_threads");
function shared(Type,length){return new Type(new SharedArrayBuffer(length*Type.BYTES_PER_ELEMENT))}
const active=new WeakSet();
function reuse(Type,length,old){return old instanceof Type&&old.length===length?old:shared(Type,length)}
function copy(a,old){const b=reuse(a.constructor,a.length,old);b.set(a);return b}
function createWorkspace(){return {state:null,geometry:null}}
function adjacency(indices,n,old=null){
 const offsets=reuse(Uint32Array,n+1,old?.offsets);offsets.fill(0);
 for(let k=0;k<indices.length;k+=2){offsets[indices[k]+1]++;offsets[indices[k+1]+1]++}
 for(let i=1;i<=n;i++)offsets[i]+=offsets[i-1];
 const cursor=offsets.slice(0,n),edges=reuse(Int32Array,indices.length,old?.edges);
 for(let k=0;k<indices.length;k+=2){const id=k/2+1;edges[cursor[indices[k]]++]=id;edges[cursor[indices[k+1]]++]=-id}
 return {offsets,edges}
}
// Optional exclusive workspace: static adjacency and geometry are copied once
// per geometry epoch. A borrowed result is valid only until the next prepare.
function prepare(f,F,workspace=null){
 if(workspace?.state&&active.has(workspace.state))throw Error("Parallel workspace is in flight");
 const n=f.p.length,theta=n<=256?0:.45,c=f.geometry(theta),g=c.grav.get(theta);
 if(!c.indices||!c.neighbours||!c.kernels)throw Error("Parallel prototype requires complete cached pairs");
 const s=workspace?.state||{},same=workspace?.geometry===c&&s.n===n;
 if(workspace)workspace.geometry=null;
 s.n=n;
 if(!same){
  const {offsets,edges}=adjacency(c.indices,n,s);s.offsets=offsets;s.edges=edges;
  s.indices=copy(c.indices,s.indices);s.geom=copy(c.neighbours,s.geom);s.kernels=copy(c.kernels,s.kernels);s.rho=copy(c.rho,s.rho);
 }
 s.lim=copy(f.shearLimiter(c),s.lim);s.ax=copy(g.ax,s.ax);s.ay=copy(g.ay,s.ay);s.du=reuse(Float64Array,n,s.du);s.du.fill(0);
 for(const name of ["m","vx","vy","cs2","pressure","tp","ts"])s[name]=reuse(Float64Array,n,s[name]);
 for(let i=0;i<n;i++){const q=f.p[i],inv=1/c.rho[i];s.m[i]=q[0];s.vx[i]=q[3];s.vy[i]=q[4];s.cs2[i]=q[8];s.ts[i]=F.thermalSound2(q);s.tp[i]=F.thermalCoeff(q[9])*q[5]*inv;s.pressure[i]=q[8]*Math.max(0,c.rho[i]-q[7])*inv*inv+s.tp[i]}
 if(workspace){workspace.state=s;workspace.geometry=c}
 return s
}
function computeRange(s,start,end){
 const {offsets,edges,indices,geom,kernels,m,vx,vy,cs2,rho,pressure,tp,ts,lim,ax,ay,du}=s;
 for(let k=start;k<end;k++){
  let x=ax[k],y=ay[k],u=du[k];
  for(let t=offsets[k];t<offsets[k+1];t++){
   const edge=edges[t],q=Math.abs(edge)-1,i=indices[2*q],j=indices[2*q+1],dx=geom[4*q],dy=geom[4*q+1],r=geom[4*q+2];
   if(!r)continue;
   const g=kernels[2*q],muf=kernels[2*q+1],dot=(vx[i]-vx[j])*dx+(vy[i]-vy[j])*dy,mu=dot*muf;
   const vis=dot<0?(-Math.sqrt(Math.max(cs2[i],cs2[j])+Math.max(ts[i],ts[j]))*mu+2*mu*mu)/((rho[i]+rho[j])/2)*.5*(lim[i]+lim[j]):0;
   const force=-(pressure[i]+pressure[j]+vis)*g,thermal=-(tp[i]+tp[j]+vis)*g,work=-.5*thermal*dot;
   if(edge>0){u+=m[j]*work;x+=m[j]*force*dx;y+=m[j]*force*dy}
   else{u+=m[i]*work;x-=m[i]*force*dx;y-=m[i]*force*dy}
  }
  ax[k]=x;ay[k]=y;du[k]=u;
 }
}
function ranges(s,count){
 const out=[],total=s.offsets[s.n];let start=0;
 for(let k=1;k<=count;k++){let end=s.n;if(k<count){const target=total*k/count;let lo=start,hi=s.n;while(lo<hi){const mid=(lo+hi)>>>1;if(s.offsets[mid]<target)lo=mid+1;else hi=mid}end=lo}out.push([start,end]);start=end}
 return out
}
function createPool(count=2){
 if(!isMainThread||typeof SharedArrayBuffer==="undefined"||!Number.isInteger(count)||count<1||count>16)throw Error("Invalid parallel worker pool");
 const workers=Array.from({length:count},()=>new Worker(__filename,{workerData:{astraHydro:true}}));
 let busy=false,closed=false,seq=0;
 function task(w,id,state,start,end){
  return new Promise((resolve,reject)=>{
   let timer;function done(err){clearTimeout(timer);w.off("message",message);w.off("error",error);w.off("exit",exit);err?reject(err):resolve()}
   function message(q){if(q.id!==id)return;done(q.error?Error(q.error):null)}
   function error(e){done(e)}function exit(code){done(Error("Parallel worker exited "+code))}
   w.on("message",message);w.once("error",error);w.once("exit",exit);timer=setTimeout(()=>done(Error("Parallel worker timeout")),30000);
   try{w.postMessage({id,state,start,end})}catch(e){done(e)}
  })
 }
 async function close(){if(!closed){closed=true;await Promise.allSettled(workers.map(w=>w.terminate()))}}
 async function run(state){
  if(closed||busy||active.has(state))throw Error("Parallel pool unavailable");busy=true;active.add(state);
  try{const id=++seq,parts=ranges(state,count);await Promise.all(workers.map((w,i)=>task(w,id,state,...parts[i])));if(!state.ax.every(Number.isFinite)||!state.ay.every(Number.isFinite)||!state.du.every(Number.isFinite))throw Error("Nonfinite parallel hydro output");return state}
  catch(e){await close();throw e}finally{active.delete(state);busy=false}
 }
 return {run,close,count}
}
if(!isMainThread&&workerData?.astraHydro)parentPort.on("message",({id,state,start,end})=>{try{computeRange(state,start,end);parentPort.postMessage({id})}catch(e){parentPort.postMessage({id,error:String(e.message||e)})}});
module.exports={adjacency,prepare,computeRange,ranges,createPool,createWorkspace};
