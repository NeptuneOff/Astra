"use strict";
function createSPHGPU(P,F){
const WG=64;
const SHADER=`
struct Params { n:u32, pad0:u32, pad1:u32, pad2:u32 }
struct Particle { pos:vec2<f32>, vel:vec2<f32>, mass:f32, h:f32, u:f32, rho0:f32, cs2:f32, pad:f32 }
struct Force { a:vec2<f32>, du:f32, limit:f32 }
@group(0) @binding(0) var<storage,read_write> state:array<Particle>;
@group(0) @binding(1) var<storage,read_write> rho:array<f32>;
@group(0) @binding(2) var<storage,read_write> forces:array<Force>;
@group(0) @binding(3) var<storage,read_write> time:array<f32>;
@group(0) @binding(4) var<uniform> params:Params;
var<workgroup> tile:array<Particle,64>;
var<workgroup> tileRho:array<f32,64>;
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
@compute @workgroup_size(64)
fn density(@builtin(global_invocation_id) id:vec3<u32>,@builtin(local_invocation_index) lane:u32){
 let i=id.x;let valid=i<params.n;var a=state[min(i,params.n-1u)];var sum=0.0;
 for(var base=0u;base<params.n;base+=64u){
  let j=base+lane;tile[lane]=state[min(j,params.n-1u)];workgroupBarrier();
  for(var k=0u;k<min(64u,params.n-base);k++){
   let b=tile[k];let h=0.5*(a.h+b.h);let d=a.pos-b.pos;
   if(dot(d,d)<4.0*h*h){sum+=b.mass*kernel(length(d),h);}
  }
  workgroupBarrier();
 }
 if(valid){rho[i]=max(sum,1e-30);}
}
@compute @workgroup_size(64)
fn acceleration(@builtin(global_invocation_id) id:vec3<u32>,@builtin(local_invocation_index) lane:u32){
 let i=id.x;let valid=i<params.n;let idx=min(i,params.n-1u);let a=state[idx];let ra=rho[idx];
 let ta=0.4*a.u/ra;let pa=a.cs2*max(0.0,ra-a.rho0)/(ra*ra)+ta;
 let ca=sqrt(a.cs2+0.56*a.u);var signal=ca;var grav=vec2<f32>(0.0);var hydro=vec2<f32>(0.0);var du=0.0;
 for(var base=0u;base<params.n;base+=64u){
  let j=base+lane;let safe=min(j,params.n-1u);tile[lane]=state[safe];tileRho[lane]=rho[safe];workgroupBarrier();
  for(var k=0u;k<min(64u,params.n-base);k++){
   if(base+k!=i){
    let b=tile[k];let d=a.pos-b.pos;let r2=dot(d,d);let h=0.5*(a.h+b.h);let soft=0.4*h;let inv=inverseSqrt(r2+soft*soft);
    grav-=b.mass*inv*inv*inv*d;
    if(r2>0.0&&r2<4.0*h*h){
     let r=sqrt(r2);let rel=dot(a.vel-b.vel,d);let rb=tileRho[k];let tb=0.4*b.u/rb;let pb=b.cs2*max(0.0,rb-b.rho0)/(rb*rb)+tb;
     let mu=h*rel/(r2+0.01*h*h);var vis=0.0;
     if(rel<0.0){let c=sqrt(max(a.cs2,b.cs2)+0.56*max(a.u,b.u));vis=(-c*mu+2.0*mu*mu)/(0.5*(ra+rb));}
     let g=gradient(r,h)/r;hydro-=b.mass*(pa+pb+vis)*g*d;
     du+=0.5*b.mass*(ta+tb+vis)*g*rel;
     signal=max(signal,0.5*(ca+sqrt(b.cs2+0.56*b.u))+1.5*max(0.0,-rel/r));
    }
   }
  }
  workgroupBarrier();
 }
 if(valid){forces[i]=Force(grav+hydro,du,min(0.12*a.h/max(signal,1e-20),0.12*sqrt(a.h/max(length(grav),1e-20))));}
}
@compute @workgroup_size(64)
fn timestep(@builtin(local_invocation_index) lane:u32){
 var dt=max(0.0,time[0]);for(var i=lane;i<params.n;i+=64u){dt=min(dt,forces[i].limit);}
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
 let L=0;for(const a of p)L=Math.max(L,Math.hypot(a[1]-X,a[2]-Y),a[6]);const V=Math.sqrt(P.G*M/L),T=L/V,D=M/(L*L),state=new Float32Array(p.length*10);
 for(let i=0;i<p.length;i++){const a=p[i];state.set([(a[1]-X)/L,(a[2]-Y)/L,(a[3]-VX)/V,(a[4]-VY)/V,a[0]/M,a[6]/L,a[5]/(V*V),a[7]/D,a[8]/(V*V),0],i*10)}
 if(!state.every(Number.isFinite)||state.some((v,i)=>[4,5,7,8].includes(i%10)&&v<=0))throw Error("Échelle GPU hors précision");
 return {state,M,X,Y,VX,VY,L,V,T,D}
}
function unpack(p,s,data,elapsed){
 const out=p.map((a,i)=>{const k=i*10,b=a.slice();b[1]=s.X+s.VX*elapsed+data[k]*s.L;b[2]=s.Y+s.VY*elapsed+data[k+1]*s.L;b[3]=s.VX+data[k+2]*s.V;b[4]=s.VY+data[k+3]*s.V;b[5]=data[k+6]*s.V*s.V;return b});
 if(out.some(a=>!a.every(Number.isFinite)||a[5]<0))throw Error("Résultat GPU non fini");
 return out
}
async function create(gpu=globalThis.navigator?.gpu){
 if(!gpu)throw Error("WebGPU indisponible");
 const adapter=await gpu.requestAdapter({powerPreference:"high-performance"});if(!adapter)throw Error("Aucun adaptateur WebGPU");
 const device=await adapter.requestDevice();let dead=false,slot=null;device.lost.then(()=>dead=true);device.addEventListener?.("uncapturederror",()=>dead=true);
 try{
 const mod=device.createShaderModule({code:SHADER});if(mod.getCompilationInfo){const info=await mod.getCompilationInfo(),errors=info.messages.filter(x=>x.type==="error");if(errors.length)throw Error(errors.map(x=>x.message).join("; "))}
 const U=GPUBufferUsage,visibility=GPUShaderStage.COMPUTE,layout=device.createBindGroupLayout({entries:[0,1,2,3,4].map(binding=>({binding,visibility,buffer:{type:binding===4?"uniform":"storage"}}))}),pipelineLayout=device.createPipelineLayout({bindGroupLayouts:[layout]});
 const pipelines={};for(const entryPoint of ["density","acceleration","timestep","drift","kick","finish"])pipelines[entryPoint]=await device.createComputePipelineAsync({layout:pipelineLayout,compute:{module:mod,entryPoint}});
 function clear(){if(slot){for(const b of slot.buffers)b.destroy();slot=null}}
 function ensure(n){if(slot?.n===n)return slot;clear();const buffers=[],buf=(size,usage)=>{const b=device.createBuffer({size,usage});buffers.push(b);return b};const state=buf(n*40,U.STORAGE|U.COPY_DST|U.COPY_SRC),rho=buf(n*4,U.STORAGE),force=buf(n*16,U.STORAGE),time=buf(16,U.STORAGE|U.COPY_DST|U.COPY_SRC),param=buf(16,U.UNIFORM|U.COPY_DST),read=buf(n*40+16,U.MAP_READ|U.COPY_DST);device.queue.writeBuffer(param,0,new Uint32Array([n,0,0,0]));const group=device.createBindGroup({layout,entries:[state,rho,force,time,param].map((buffer,binding)=>({binding,resource:{buffer}}))});return slot={n,buffers,state,time,read,group}}
 async function advance(p,days,budget=1){if(dead)throw Error("GPU perdu");const s=pack(p),n=p.length,b=ensure(n),normalized=days/s.T;if(!Number.isFinite(normalized)||normalized<=0||normalized>1e20)throw Error("Pas GPU invalide");
 device.queue.writeBuffer(b.state,0,s.state);device.queue.writeBuffer(b.time,0,new Float32Array([normalized,0,0,0]));const enc=device.createCommandEncoder();
 for(let i=0;i<budget;i++){for(const entry of ["density","acceleration","timestep","drift","density","acceleration","kick","finish"]){const pass=enc.beginComputePass();pass.setPipeline(pipelines[entry]);pass.setBindGroup(0,b.group);pass.dispatchWorkgroups(entry==="timestep"||entry==="finish"?1:Math.ceil(n/WG));pass.end()}}
 enc.copyBufferToBuffer(b.state,0,b.read,0,n*40);enc.copyBufferToBuffer(b.time,0,b.read,n*40,16);device.queue.submit([enc.finish()]);await b.read.mapAsync(GPUMapMode.READ);let data;try{data=new Float32Array(b.read.getMappedRange().slice(0))}finally{b.read.unmap()}
 const elapsed=data[n*10+1]*s.T,steps=Math.round(data[n*10+3]);if(dead||!Number.isFinite(elapsed)||elapsed<=0||elapsed>days*(1+1e-5)||steps<1||steps>budget)throw Error("Résultat temporel GPU invalide");
 return {p:unpack(p,s,data,elapsed),days:elapsed,steps}
 }
 return {advance,dispose(){clear();dead=true;device.destroy()},name:adapter.info?.description||adapter.info?.device||"WebGPU"}
 }catch(e){device.destroy();throw e}
}
return {SHADER,pack,unpack,create}
}
if(typeof module!=="undefined")module.exports=createSPHGPU(require("./physics.js"),require("./fluid.js"));
if(typeof window!=="undefined")window.AstraSPHGPU=createSPHGPU(window.AstraPhysics,window.AstraFluid);
