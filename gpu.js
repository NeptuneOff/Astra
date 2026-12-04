"use strict";
function createGPU(){
const SHADER=`
struct Params { n: u32, dt: f32, eps2: f32, pad: f32 }
@group(0) @binding(0) var<storage, read> src: array<vec4<f32>>;
@group(0) @binding(1) var<storage, read_write> dst: array<vec4<f32>>;
@group(0) @binding(2) var<storage, read> mass: array<f32>;
@group(0) @binding(3) var<uniform> p: Params;
fn accel(i: u32) -> vec2<f32> {
 let x = src[i].xy;
 var a = vec2<f32>(0.0, 0.0);
 for (var j: u32=0u; j<p.n; j=j+1u) {
   if (j != i) { let d=src[j].xy-x; let inv=inverseSqrt(dot(d,d)+p.eps2); a=a+d*(mass[j]*inv*inv*inv); }
 }
 return a;
}
@compute @workgroup_size(128)
fn drift(@builtin(global_invocation_id) id: vec3<u32>) {
 let i=id.x; if(i>=p.n){return;}
 let q=src[i]; let v=q.zw+accel(i)*(0.5*p.dt);
 dst[i]=vec4<f32>(q.xy+v*p.dt,v);
}
@compute @workgroup_size(128)
fn kick(@builtin(global_invocation_id) id: vec3<u32>) {
 let i=id.x; if(i>=p.n){return;}
 let q=src[i]; dst[i]=vec4<f32>(q.xy,q.zw+accel(i)*(0.5*p.dt));
}`;
function pack(p){if(!Array.isArray(p)||!p.length||p.length>5000||p.some(b=>![b.x,b.y,b.vx,b.vy,b.m].every(Number.isFinite)||b.m<=0))throw Error("Population invalide");const state=new Float32Array(p.length*4),mass=new Float32Array(p.length),groups=new Float32Array(p.length);p.forEach((b,i)=>{state.set([b.x,b.y,b.vx,b.vy],i*4);mass[i]=b.m;groups[i]=b.group||0});return {state,mass,groups}}
async function create(p,{dt=.006,soft=.025}={}){if(!navigator.gpu)throw Error("WebGPU indisponible");const adapter=await navigator.gpu.requestAdapter({powerPreference:"high-performance"});if(!adapter)throw Error("Adaptateur GPU indisponible");const device=await adapter.requestDevice(),{state,mass,groups}=pack(p),n=p.length,U=GPUBufferUsage;const buffers=[];
try{const buf=(size,usage)=>{const b=device.createBuffer({size,usage});buffers.push(b);return b};const a=buf(state.byteLength,U.STORAGE|U.COPY_SRC|U.COPY_DST),b=buf(state.byteLength,U.STORAGE|U.COPY_SRC|U.COPY_DST),m=buf(mass.byteLength,U.STORAGE|U.COPY_DST),param=buf(16,U.UNIFORM|U.COPY_DST),read=buf(state.byteLength,U.MAP_READ|U.COPY_DST);device.queue.writeBuffer(a,0,state);device.queue.writeBuffer(m,0,mass);const raw=new ArrayBuffer(16),v=new DataView(raw);v.setUint32(0,n,true);v.setFloat32(4,dt,true);v.setFloat32(8,soft*soft,true);device.queue.writeBuffer(param,0,raw);
const mod=device.createShaderModule({code:SHADER});if(mod.getCompilationInfo){const info=await mod.getCompilationInfo(),errors=info.messages.filter(x=>x.type==="error");if(errors.length)throw Error(errors.map(x=>x.message).join("; "))}
const d=await device.createComputePipelineAsync({layout:"auto",compute:{module:mod,entryPoint:"drift"}}),k=await device.createComputePipelineAsync({layout:"auto",compute:{module:mod,entryPoint:"kick"}});
const bind=(pipeline,src,dst)=>device.createBindGroup({layout:pipeline.getBindGroupLayout(0),entries:[{binding:0,resource:{buffer:src}},{binding:1,resource:{buffer:dst}},{binding:2,resource:{buffer:m}},{binding:3,resource:{buffer:param}}]});const ab=bind(d,a,b),ba=bind(k,b,a);let busy=false,dead=false,t=0;device.lost.then(()=>{dead=true});
function display(s){const out=new Float32Array(n*3);for(let i=0;i<n;i++){out[i*3]=s[i*4];out[i*3+1]=s[i*4+1];out[i*3+2]=groups[i]}return out}
return {initial:display(state),async step(){if(dead||busy)throw Error("GPU occupé ou indisponible");busy=true;try{const enc=device.createCommandEncoder();for(const [pipeline,group] of [[d,ab],[k,ba]]){const pass=enc.beginComputePass();pass.setPipeline(pipeline);pass.setBindGroup(0,group);pass.dispatchWorkgroups(Math.ceil(n/128));pass.end()}enc.copyBufferToBuffer(a,0,read,0,state.byteLength);device.queue.submit([enc.finish()]);await read.mapAsync(GPUMapMode.READ);const result=new Float32Array(read.getMappedRange().slice(0));read.unmap();t+=dt;return {t,data:display(result),state:result}}finally{busy=false}},dispose(){dead=true;for(const b of buffers)b.destroy();device.destroy()}}
}catch(e){for(const b of buffers)b.destroy();device.destroy();throw e}}
return {SHADER,pack,create}
}
if(typeof module!=="undefined")module.exports=createGPU();
if(typeof window!=="undefined")window.AstraGPU=createGPU();
