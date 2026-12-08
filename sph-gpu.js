"use strict";
function createSPHGPU(P,F){
const WG=64;
const SHADER=`
struct Params { n:u32, side:u32, coarse:u32, reductionGroups:u32 }
struct Particle { pos:vec2<f32>, vel:vec2<f32>, mass:f32, h:f32, u:f32, rho0:f32, cs2:f32, thermal:f32 }
struct Force { a:vec2<f32>, du:f32, limit:f32 }
@group(0) @binding(0) var<storage,read_write> state:array<Particle>;
@group(0) @binding(1) var<storage,read_write> rho:array<vec4<f32>>;
@group(0) @binding(2) var<storage,read_write> forces:array<Force>;
@group(0) @binding(3) var<storage,read_write> time:array<f32>;
@group(0) @binding(4) var<uniform> params:Params;
@group(0) @binding(5) var<storage,read_write> heads:array<atomic<u32>>;
@group(0) @binding(6) var<storage,read_write> links:array<u32>;
@group(0) @binding(7) var<storage,read_write> gravities:array<vec2<f32>>;
@group(0) @binding(8) var<storage,read_write> limiters:array<f32>;
var<workgroup> tile:array<vec4<f32>,64>;
var<workgroup> minima:array<f32,64>;
fn kernel(r:f32,h:f32)->f32{
 let q=r/h; if(q>=2.0){return 0.0;} let k=10.0/(7.0*3.141592653589793*h*h);
 if(q<1.0){return k*(1.0-1.5*q*q+0.75*q*q*q);}
 let d=2.0-q;return k*0.25*d*d*d;
}
fn gradient(r:f32,h:f32)->f32{
 let q=r/h;let k=10.0/(7.0*3.141592653589793*h*h*h);
 if(q<1.0){return k*(-3.0*q+2.25*q*q);}
 let d=2.0-q;return -0.75*k*d*d;
}
fn cell(pos:vec2<f32>)->vec2<i32>{
 let side=i32(params.side);return clamp(vec2<i32>(floor((pos+vec2<f32>(2.0))*f32(side)*0.25)),vec2<i32>(0),vec2<i32>(side-1));
}
fn cellIndex(x:i32,y:i32)->u32{return u32(y)*params.side+u32(x);}
// After neighbor lists, coarse-cell IDs and the maximum timestep reduction region.
fn thermalSlot(i:u32)->u32{return 2u*params.n+4097u+(params.n+63u)/64u+i;}
fn thermalSound2(a:Particle)->f32{return a.thermal*(1.0+a.thermal)*a.u;}
@compute @workgroup_size(64)
fn clearGrid(@builtin(global_invocation_id) id:vec3<u32>){
 if(id.x<params.side*params.side){atomicStore(&heads[id.x],0xffffffffu);}
}
@compute @workgroup_size(64)
fn buildGrid(@builtin(global_invocation_id) id:vec3<u32>){
 let i=id.x;if(i>=params.n){return;}let c=cell(state[i].pos);links[i]=atomicExchange(&heads[cellIndex(c.x,c.y)],i);
}
@compute @workgroup_size(64)
fn density(@builtin(global_invocation_id) id:vec3<u32>){
 let i=id.x;if(i>=params.n){return;}let a=state[i];let c=cell(a.pos);var sum=0.0;var div=0.0;var curl=0.0;let last=i32(params.side)-1;
 for(var y=max(0,c.y-1);y<=min(last,c.y+1);y++){
  for(var x=max(0,c.x-1);x<=min(last,c.x+1);x++){
   for(var j=atomicLoad(&heads[cellIndex(x,y)]);j!=0xffffffffu;j=links[j]){
    let b=state[j];let h=0.5*(a.h+b.h);let d=a.pos-b.pos;let r2=dot(d,d);if(r2<4.0*h*h){let r=sqrt(r2);sum+=b.mass*kernel(r,h);if(j!=i&&r2>0.0){let g=gradient(r,h)/r;let v=b.vel-a.vel;div+=b.mass*dot(v,d)*g;curl+=b.mass*(v.y*d.x-v.x*d.y)*g;}}
   }
  }
 }
 let ra=max(sum,1e-30);let ta=a.thermal*a.u/ra;let pa=a.cs2*max(0.0,ra-a.rho0)/(ra*ra)+ta;
 let ts=thermalSound2(a);links[thermalSlot(i)]=bitcast<u32>(ts);let sound=sqrt(a.cs2+ts);rho[i]=vec4<f32>(ra,pa,ta,sound);limiters[i]=abs(div)/(abs(div)+abs(curl)+1e-4*ra*sound/a.h);
}
// A symmetric two-level gravity grid: near cell pairs are exact; distant
// cells exchange monopole forces at their centres of mass. Every member
// receives its cell's far acceleration, conserving pair torque and momentum
// up to Float32 roundoff.
const COARSE_OFFSET:u32=16384u;
fn coarseCell(p:vec2<f32>)->vec2<i32>{let side=i32(params.coarse);return clamp(vec2<i32>(floor((p+vec2<f32>(2.0))*f32(side)*0.25)),vec2<i32>(0),vec2<i32>(side-1));}
fn coarseIndex(c:vec2<i32>)->u32{return u32(c.y)*params.coarse+u32(c.x);}
fn coarseCoord(i:u32)->vec2<i32>{return vec2<i32>(i32(i%params.coarse),i32(i/params.coarse));}
fn cellCenter(i:u32)->vec2<f32>{return gravities[params.n+3u*i];}
fn cellData(i:u32)->vec2<f32>{return gravities[params.n+3u*i+1u];}
fn nearCell(a:vec2<i32>,b:vec2<i32>)->bool{let d=abs(a-b);return max(d.x,d.y)<=5;}
@compute @workgroup_size(64)
fn clearCoarse(@builtin(global_invocation_id) id:vec3<u32>){let i=id.x;if(i<params.coarse*params.coarse){atomicStore(&heads[COARSE_OFFSET+i],0xffffffffu);}}
@compute @workgroup_size(64)
fn buildCoarse(@builtin(global_invocation_id) id:vec3<u32>){let i=id.x;if(i>=params.n){return;}let c=coarseIndex(coarseCell(state[i].pos));links[params.n+i]=atomicExchange(&heads[COARSE_OFFSET+c],i);}
@compute @workgroup_size(64)
fn summarizeCoarse(@builtin(global_invocation_id) id:vec3<u32>){let i=id.x;if(i>=params.coarse*params.coarse){return;}var m=0.0;var h=0.0;var center=vec2<f32>(0.0);for(var j=atomicLoad(&heads[COARSE_OFFSET+i]);j!=0xffffffffu;j=links[params.n+j]){let p=state[j];m+=p.mass;h+=p.mass*p.h;center+=p.mass*p.pos;}if(m>0.0){center/=m;h/=m;}gravities[params.n+3u*i]=center;gravities[params.n+3u*i+1u]=vec2<f32>(m,h);}
// Compact occupied cells in original index order, preserving force summation order.
@compute @workgroup_size(1)
fn activeCoarse(){var used=0u;let base=2u*params.n;for(var j=0u;j<params.coarse*params.coarse;j++){if(cellData(j).x>0.0){links[base+1u+used]=j;used++;}}links[base]=used;}
@compute @workgroup_size(64)
fn farCoarse(@builtin(global_invocation_id) id:vec3<u32>){let i=id.x;let count=params.coarse*params.coarse;if(i>=count){return;}let data=cellData(i);var a=vec2<f32>(0.0);if(data.x>0.0){let center=cellCenter(i);let c=coarseCoord(i);let base=2u*params.n;for(var k=0u;k<links[base];k++){let j=links[base+1u+k];let b=cellData(j);if(nearCell(c,coarseCoord(j))){continue;}let d=cellCenter(j)-center;let soft=0.2*(data.y+b.y);let inv=inverseSqrt(dot(d,d)+soft*soft);a+=b.x*inv*inv*inv*d;}}gravities[params.n+3u*i+2u]=a;}
@compute @workgroup_size(64)
fn nearCoarse(@builtin(global_invocation_id) id:vec3<u32>){let i=id.x;if(i>=params.n){return;}let a=state[i];let c=coarseCell(a.pos);let last=i32(params.coarse)-1;var g=gravities[params.n+3u*coarseIndex(c)+2u];for(var y=max(0,c.y-5);y<=min(last,c.y+5);y++){for(var x=max(0,c.x-5);x<=min(last,c.x+5);x++){let k=coarseIndex(vec2<i32>(x,y));for(var j=atomicLoad(&heads[COARSE_OFFSET+k]);j!=0xffffffffu;j=links[params.n+j]){if(j==i){continue;}let b=state[j];let d=b.pos-a.pos;let soft=0.2*(a.h+b.h);let inv=inverseSqrt(dot(d,d)+soft*soft);g+=b.mass*inv*inv*inv*d;}}}gravities[i]=g;}
@compute @workgroup_size(64)
fn gravityPass(@builtin(global_invocation_id) id:vec3<u32>,@builtin(local_invocation_index) lane:u32){
 let i=id.x;let valid=i<params.n;let idx=min(i,params.n-1u);let a=state[idx];var grav=vec2<f32>(0.0);
 for(var base=0u;base<params.n;base+=64u){
  let j=min(base+lane,params.n-1u);let q=state[j];tile[lane]=vec4<f32>(q.pos,q.mass,q.h);workgroupBarrier();
  for(var k=0u;k<min(64u,params.n-base);k++){
   if(base+k!=i){let b=tile[k];let d=a.pos-b.xy;let soft=0.2*(a.h+b.w);let inv=inverseSqrt(dot(d,d)+soft*soft);grav-=b.z*inv*inv*inv*d;}
  }
  workgroupBarrier();
 }
 if(valid){gravities[i]=grav;}
}
@compute @workgroup_size(64)
fn refreshPressure(@builtin(global_invocation_id) id:vec3<u32>){let i=id.x;if(i>=params.n){return;}let a=state[i];let ra=rho[i].x;let ta=a.thermal*a.u/ra;let ts=thermalSound2(a);links[thermalSlot(i)]=bitcast<u32>(ts);rho[i]=vec4<f32>(ra,a.cs2*max(0.0,ra-a.rho0)/(ra*ra)+ta,ta,sqrt(a.cs2+ts));}
@compute @workgroup_size(64)
fn shear(@builtin(global_invocation_id) id:vec3<u32>){
 let i=id.x;if(i>=params.n){return;}let a=state[i];let c=cell(a.pos);let last=i32(params.side)-1;var div=0.0;var curl=0.0;
 for(var y=max(0,c.y-1);y<=min(last,c.y+1);y++){for(var x=max(0,c.x-1);x<=min(last,c.x+1);x++){
  for(var j=atomicLoad(&heads[cellIndex(x,y)]);j!=0xffffffffu;j=links[j]){
   if(j==i){continue;}let b=state[j];let d=a.pos-b.pos;let r2=dot(d,d);let h=0.5*(a.h+b.h);
   if(r2>0.0&&r2<4.0*h*h){let r=sqrt(r2);let g=gradient(r,h)/r;let v=b.vel-a.vel;div+=b.mass*dot(v,d)*g;curl+=b.mass*(v.y*d.x-v.x*d.y)*g;}
  }
 }}
 let z=rho[i];limiters[i]=abs(div)/(abs(div)+abs(curl)+1e-4*z.x*z.w/a.h);
}
fn accelerationAt(i:u32,cached:bool){
 if(i>=params.n){return;}let a=state[i];let grav=gravities[i];let ca=rho[i];var ats=thermalSound2(a);if(cached){ats=bitcast<f32>(links[thermalSlot(i)]);}var signal=ca.w;var hydro=vec2<f32>(0.0);var du=0.0;let cellA=cell(a.pos);let last=i32(params.side)-1;
 for(var y=max(0,cellA.y-1);y<=min(last,cellA.y+1);y++){
  for(var x=max(0,cellA.x-1);x<=min(last,cellA.x+1);x++){
   for(var j=atomicLoad(&heads[cellIndex(x,y)]);j!=0xffffffffu;j=links[j]){
    if(j==i){continue;}let b=state[j];let d=a.pos-b.pos;let r2=dot(d,d);let h=0.5*(a.h+b.h);
    if(r2>0.0&&r2<4.0*h*h){
     let r=sqrt(r2);let rel=dot(a.vel-b.vel,d);let cb=rho[j];let mu=h*rel/(r2+0.01*h*h);var vis=0.0;
     if(rel<0.0){var bts=thermalSound2(b);if(cached){bts=bitcast<f32>(links[thermalSlot(j)]);}let c=sqrt(max(a.cs2,b.cs2)+max(ats,bts));vis=(-c*mu+2.0*mu*mu)/(0.5*(ca.x+cb.x))*0.5*(limiters[i]+limiters[j]);}
     let g=gradient(r,h)/r;hydro-=b.mass*(ca.y+cb.y+vis)*g*d;
     du+=0.5*b.mass*(ca.z+cb.z+vis)*g*rel;
     signal=max(signal,0.5*(ca.w+cb.w)+1.5*max(0.0,-rel/r));
    }
   }
  }
 }
 forces[i]=Force(grav+hydro,du,min(0.12*a.h/max(signal,1e-20),0.12*sqrt(a.h/max(length(grav+hydro),1e-20))));
}
@compute @workgroup_size(64)
fn acceleration(@builtin(global_invocation_id) id:vec3<u32>){accelerationAt(id.x,true);}
@compute @workgroup_size(64)
fn accelerationReference(@builtin(global_invocation_id) id:vec3<u32>){accelerationAt(id.x,false);}
// Scratch tail of links follows both neighbor lists and the 4097 coarse-cell words.
fn reductionBase()->u32{return 2u*params.n+4097u;}
@compute @workgroup_size(64)
fn timestepPartial(@builtin(global_invocation_id) id:vec3<u32>,@builtin(local_invocation_index) lane:u32,@builtin(workgroup_id) group:vec3<u32>){
 var dt=max(0.0,time[0]);if(id.x<params.n){dt=min(dt,forces[id.x].limit);}
 minima[lane]=dt;workgroupBarrier();
 for(var stride=32u;stride>0u;stride/=2u){if(lane<stride){minima[lane]=min(minima[lane],minima[lane+stride]);}workgroupBarrier();}
 if(lane==0u){links[reductionBase()+group.x]=bitcast<u32>(minima[0]);}
}
@compute @workgroup_size(64)
fn timestep(@builtin(local_invocation_index) lane:u32){
 var dt=max(0.0,time[0]);
 if(params.reductionGroups>0u){for(var i=lane;i<params.reductionGroups;i+=64u){dt=min(dt,bitcast<f32>(links[reductionBase()+i]));}}
 else{for(var i=lane;i<params.n;i+=64u){dt=min(dt,forces[i].limit);}}
 minima[lane]=dt;workgroupBarrier();
 for(var stride=32u;stride>0u;stride/=2u){if(lane<stride){minima[lane]=min(minima[lane],minima[lane+stride]);}workgroupBarrier();}
 if(lane==0u){time[2]=minima[0];}
}
@compute @workgroup_size(64)
fn drift(@builtin(global_invocation_id) id:vec3<u32>){
 let i=id.x;if(i>=params.n){return;}let dt=time[2];var a=state[i];let f=forces[i];a.vel+=0.5*dt*f.a;a.u=max(0.0,a.u+0.5*dt*f.du);a.pos+=dt*a.vel;state[i]=a;
}
@compute @workgroup_size(64)
fn kick(@builtin(global_invocation_id) id:vec3<u32>){
 let i=id.x;if(i>=params.n){return;}let dt=time[2];var a=state[i];let f=forces[i];a.vel+=0.5*dt*f.a;a.u=max(0.0,a.u+0.5*dt*f.du);state[i]=a;
}
@compute @workgroup_size(1)
fn finish(){let dt=time[2];time[0]=max(0.0,time[0]-dt);time[1]+=dt;if(dt>0.0){time[3]+=1.0;}}
`;
function pack(p){
 if(!p.length||p.length>F.MAX)throw Error("Population GPU invalide");
 let M=0,X=0,Y=0,VX=0,VY=0;for(const a of p){M+=a[0];X+=a[0]*a[1];Y+=a[0]*a[2];VX+=a[0]*a[3];VY+=a[0]*a[4]}X/=M;Y/=M;VX/=M;VY/=M;
 let L=0;for(const a of p)L=Math.max(L,Math.hypot(a[1]-X,a[2]-Y),a[6]);const V=Math.sqrt(P.G*M/L),T=L/V,D=M/(L*L),state=new Float32Array(p.length*10);let maxH=0,minH=Infinity;
 for(let i=0;i<p.length;i++){const a=p[i];maxH=Math.max(maxH,a[6]/L);minH=Math.min(minH,a[6]/L);state.set([(a[1]-X)/L,(a[2]-Y)/L,(a[3]-VX)/V,(a[4]-VY)/V,a[0]/M,a[6]/L,a[5]/(V*V),a[7]/D,a[8]/(V*V),F.thermalCoeff(a[9])],i*10)}
 if(!state.every(Number.isFinite)||state.some((v,i)=>[4,5,7,8].includes(i%10)&&v<=0))throw Error("Échelle GPU hors précision");
 if(minH<2e-6)throw Error("Écart d’échelles incompatible avec Float32");return {state,M,X,Y,VX,VY,L,V,T,D,side:Math.max(1,Math.min(128,Math.floor(1.99999/maxH)))}
}
function unpack(p,s,data,elapsed){
 const out=p.map((a,i)=>{const k=i*10,b=a.slice();b[1]=a[1]+s.VX*elapsed+(data[k]-s.state[k])*s.L;b[2]=a[2]+s.VY*elapsed+(data[k+1]-s.state[k+1])*s.L;b[3]=a[3]+(data[k+2]-s.state[k+2])*s.V;b[4]=a[4]+(data[k+3]-s.state[k+3])*s.V;b[5]=Math.max(0,a[5]+(data[k+6]-s.state[k+6])*s.V*s.V);return b});
 if(out.some(a=>!a.every(Number.isFinite)||a[5]<0))throw Error("Résultat GPU non fini");
 return out
}
async function create(gpu=globalThis.navigator?.gpu){
 if(!gpu)throw Error("WebGPU indisponible");
 const adapter=await gpu.requestAdapter({powerPreference:"high-performance"});if(!adapter)throw Error("Aucun adaptateur WebGPU");
 const device=await adapter.requestDevice();let dead=false,slot=null,resident=null;device.lost.then(()=>dead=true);device.addEventListener?.("uncapturederror",()=>dead=true);
 try{
 const mod=device.createShaderModule({code:SHADER});if(mod.getCompilationInfo){const info=await mod.getCompilationInfo(),errors=info.messages.filter(x=>x.type==="error");if(errors.length)throw Error(errors.map(x=>x.message).join("; "))}
 const U=GPUBufferUsage,visibility=GPUShaderStage.COMPUTE,layout=device.createBindGroupLayout({entries:[0,1,2,3,4,5,6,7,8].map(binding=>({binding,visibility,buffer:{type:binding===4?"uniform":"storage"}}))}),pipelineLayout=device.createPipelineLayout({bindGroupLayouts:[layout]});
 const pipelines={};for(const entryPoint of ["clearGrid","buildGrid","density","gravityPass","clearCoarse","buildCoarse","summarizeCoarse","activeCoarse","farCoarse","nearCoarse","refreshPressure","shear","acceleration","accelerationReference","timestepPartial","timestep","drift","kick","finish"])pipelines[entryPoint]=await device.createComputePipelineAsync({layout:pipelineLayout,compute:{module:mod,entryPoint}});
 function clear(){resident=null;if(slot){for(const b of slot.buffers)b.destroy();slot=null}}
 function ensure(n){if(slot?.capacity>=n)return slot;const capacity=Math.min(F.MAX,Math.max(64,2**Math.ceil(Math.log2(n))));clear();const buffers=[],buf=(size,usage)=>{const b=device.createBuffer({size,usage});buffers.push(b);return b};const state=buf(capacity*40,U.STORAGE|U.COPY_DST|U.COPY_SRC),rho=buf(capacity*16,U.STORAGE),force=buf(capacity*16,U.STORAGE),time=buf(16,U.STORAGE|U.COPY_DST|U.COPY_SRC),param=buf(16,U.UNIFORM|U.COPY_DST),read=buf(capacity*40+16,U.MAP_READ|U.COPY_DST),heads=buf((128*128+64*64)*4,U.STORAGE),links=buf(capacity*12+(64*64+1+Math.ceil(capacity/WG))*4,U.STORAGE),gravities=buf((capacity+3*64*64)*8,U.STORAGE),limiters=buf(capacity*4,U.STORAGE);const group=device.createBindGroup({layout,entries:[state,rho,force,time,param,heads,links,gravities,limiters].map((buffer,binding)=>({binding,resource:{buffer}}))});return slot={capacity,buffers,state,time,read,group,param}}
 // Experimental continuation is an ownership contract: token and exact returned
 // snapshot must be unchanged. The production session invalidates it on edits,
 // CPU execution, chemistry and fallback. Default is still the repacked path.
 async function advance(p,days,budget=1,gravityMode="auto",reductionMode="auto",options={}){if(dead)throw Error("GPU perdu");
 const previous=resident;resident=null;const n=p.length,coarse=gravityMode==="cells"||(gravityMode==="auto"&&n>=8192)?64:0;
 const reused=!!(options.resident&&previous&&options.token===previous.token&&previous.p===p&&previous.slot===slot&&previous.coarse===coarse&&previous.batches<4);
 const s=reused?previous.frame:pack(p),b=ensure(n),normalized=days/s.T;if(!Number.isFinite(normalized)||normalized<=0||normalized>1e20)throw Error("Pas GPU invalide");
 const groups=reductionMode==="parallel"||(reductionMode==="auto"&&n>=1024)?Math.ceil(n/WG):0;device.queue.writeBuffer(b.param,0,new Uint32Array([n,s.side,coarse,groups]));if(!reused)device.queue.writeBuffer(b.state,0,s.state);device.queue.writeBuffer(b.time,0,new Float32Array([normalized,0,0,0]));const enc=device.createCommandEncoder();
 const pass=enc.beginComputePass();pass.setBindGroup(0,b.group);function dispatch(entry){pass.setPipeline(pipelines[entry]);pass.dispatchWorkgroups(entry==="timestep"||entry==="finish"||entry==="activeCoarse"?1:entry==="clearGrid"?Math.ceil(s.side*s.side/WG):["clearCoarse","summarizeCoarse","farCoarse"].includes(entry)?Math.ceil(coarse*coarse/WG):Math.ceil(n/WG))}
 let geometryBuilds=0;
 function geometry(){geometryBuilds++;for(const entry of ["clearGrid","buildGrid","density"])dispatch(entry);for(const entry of coarse?["clearCoarse","buildCoarse","summarizeCoarse","activeCoarse","farCoarse","nearCoarse"]:["gravityPass"])dispatch(entry)}
 const accelerationEntry=options.thermalCache===false?"accelerationReference":"acceleration";
 // At the last kick, positions and smoothing lengths did not change. Only
 // pressure, thermal sound and velocity-dependent shear need refreshing.
 // This path requires the existing bounded resident checkpoint and is opt-in.
 const geometryReused=reused&&options.reuseGeometry===true;
 if(!geometryReused)geometry();for(let i=0;i<budget;i++){if(i||geometryReused){dispatch("refreshPressure");dispatch("shear")}dispatch(accelerationEntry);if(groups)dispatch("timestepPartial");dispatch("timestep");dispatch("drift");geometry();for(const entry of [accelerationEntry,"kick","finish"])dispatch(entry)}pass.end();

 enc.copyBufferToBuffer(b.state,0,b.read,0,n*40);enc.copyBufferToBuffer(b.time,0,b.read,n*40,16);device.queue.submit([enc.finish()]);const bytes=n*40+16;await b.read.mapAsync(GPUMapMode.READ,0,bytes);try{const data=new Float32Array(b.read.getMappedRange(0,bytes));
 const elapsed=data[n*10+1]*s.T,steps=Math.round(data[n*10+3]);if(dead||!Number.isFinite(elapsed)||elapsed<=0||elapsed>days*(1+1e-5)||steps<1||steps>budget)throw Error("Résultat temporel GPU invalide");
 if(coarse){for(let i=0;i<n;i++)if(Math.abs(data[i*10])>=1.9||Math.abs(data[i*10+1])>=1.9)throw Error("Matière hors grille gravitationnelle GPU")}
 const out=unpack(p,s,data,elapsed);let token=null;
 if(options.resident){
  let span=0;for(let i=0;i<n;i++)span=Math.max(span,Math.hypot(data[i*10],data[i*10+1]));
  const batches=reused?previous.batches+1:1;
  // Retain a Float32 checkpoint only for differential reconstruction against
  // the authoritative Float64 host state. Rebase before scale drift grows.
  if(span<=1.2&&batches<4){s.state.set(data.subarray(0,n*10));token={};resident={p:out,frame:s,slot:b,coarse,batches,token}}
 }
 return {p:out,days:elapsed,steps,gravity:coarse?"cells":"direct",resident:reused,geometryReused,geometryBuilds,uploadBytes:reused?0:n*40,continuation:token}
 }finally{b.read.unmap()}
 }
 return {advance,invalidateResident(){resident=null},dispose(){clear();dead=true;device.destroy()},name:adapter.info?.description||adapter.info?.device||"WebGPU",software:!!adapter.info?.isFallbackAdapter||/swiftshader|llvmpipe|software/i.test(adapter.info?.description||"")}
 }catch(e){device.destroy();throw e}
}
return {SHADER,pack,unpack,create}
}
if(typeof module!=="undefined")module.exports=createSPHGPU(require("./physics.js"),require("./fluid.js"));
if(typeof window!=="undefined")window.AstraSPHGPU=createSPHGPU(window.AstraPhysics,window.AstraFluid);
