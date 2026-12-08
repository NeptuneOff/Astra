"use strict";
// Large-population WebGPU capacity/accuracy gate. SwiftShader in CI is a
// software adapter; these timings are not physical GPU performance.
const {chromium}=require("playwright"),assert=require("node:assert/strict"),http=require("node:http"),fs=require("node:fs/promises"),path=require("node:path");
const args=Object.fromEntries(process.argv.slice(2).map(s=>{const m=/^--([a-z]+)=(.+)$/.exec(s);if(!m)throw Error("Invalid argument "+s);return [m[1],m[2]]}));
for(const k of Object.keys(args))if(!["count","scene","adapter","channel"].includes(k))throw Error("Unknown option "+k);
const n=Number(args.count??131072),scene=args.scene??"fluidmoon",hardware=args.adapter==="hardware";if(args.adapter&&!["hardware","software"].includes(args.adapter))throw Error("Invalid adapter");
if(![65536,131072].includes(n)||!["fluidimpact","fluidmoon"].includes(scene))throw Error("Invalid GPU capacity experiment");
const root=__dirname,server=http.createServer(async(req,res)=>{try{
 const u=new URL(req.url,"http://localhost"),f=path.resolve(root,u.pathname==="/"? "index.html":u.pathname.slice(1));
 if(!f.startsWith(root+path.sep)){res.writeHead(403);return res.end()}
 const b=await fs.readFile(f);res.setHeader("Content-Type",f.endsWith(".html")?"text/html; charset=utf-8":f.endsWith(".css")?"text/css; charset=utf-8":"application/javascript; charset=utf-8");res.end(b);
 }catch(e){res.writeHead(404);res.end()}});
(async()=>{
 await new Promise((resolve,reject)=>{server.once("error",reject);server.listen(0,"127.0.0.1",resolve)});let browser;
 try{
  browser=await chromium.launch({headless:!hardware,...(args.channel?{channel:args.channel}:{}),args:hardware?["--enable-unsafe-webgpu"]:["--no-sandbox","--enable-unsafe-webgpu","--use-angle=swiftshader","--enable-unsafe-swiftshader"]});
  const page=await browser.newPage();await page.goto("http://127.0.0.1:"+server.address().port+"/?experimentalCapacity=1");await page.waitForFunction(()=>document.querySelector("#bootStatus").hidden);
  const result=await page.evaluate(async({n,scene,hardware})=>{
   const F=window.AstraFluid,W=window.AstraSPHWorld;if(F.MAX!==131072||!navigator.gpu)throw Error("Expanded WebGPU unavailable");
   await new Promise((resolve,reject)=>{const s=document.createElement("script");s.src="sph-gpu.js?v=0460";s.onload=resolve;s.onerror=reject;document.head.append(s)});
   const G=window.AstraSPHGPU,adapter=await navigator.gpu.requestAdapter({powerPreference:"high-performance"});if(!adapter)throw Error("No WebGPU adapter");
   const limits=adapter.limits,requiredBytes=n*40+16,groups=Math.ceil(n/64);
   if(limits.maxBufferSize<requiredBytes||limits.maxStorageBufferBindingSize<n*40||limits.maxComputeWorkgroupsPerDimension<groups)throw Error("Adapter limits too small");
   const f=W.scene(scene,n,{seed:7,variation:.35}).setGravityMode("wasm").setHydroMode("wasm"),p=f.snapshot().p,scale=G.pack(p);
   if(p.length!==n)throw Error("Population mismatch");
   const initial=f.momentum(),mass=f.mass(),energy=f.energy(),gpu=await G.create();let result;
   try{if(hardware&&gpu.software)throw Error("Hardware validation refused: software WebGPU adapter");const start=performance.now();result=await gpu.advance(p,.05/86400,1,"cells","parallel");const gpuMs=performance.now()-start;
    if(result.p.length!==n||result.steps!==1||result.gravity!=="cells"||!(result.days>0&&result.days<=.05/86400*(1+1e-5)))throw Error("Invalid expanded GPU result");
    const dt=result.days,t=performance.now(),cpuLimit=f.limit([],dt);if(cpuLimit<dt*(1-1e-6))throw Error("GPU exceeds CPU step criterion");
    f.kick([],dt/2);f.drift(dt);f.kick([],dt/2);const cpuMs=performance.now()-t;
    let err=0,norm=0,maxPos=0,maxVel=0,maxHeat=0,finite=true,unchanged=true;
    for(let i=0;i<n;i++){const a=p[i],b=f.p[i],c=result.p[i],m=a[0];err+=m*((b[3]-c[3])**2+(b[4]-c[4])**2);norm+=m*((b[3]-a[3])**2+(b[4]-a[4])**2);
     maxPos=Math.max(maxPos,Math.hypot(b[1]-c[1],b[2]-c[2])/scale.L);maxVel=Math.max(maxVel,Math.hypot(b[3]-c[3],b[4]-c[4])/scale.V);maxHeat=Math.max(maxHeat,Math.abs(b[5]-c[5])/(scale.V*scale.V));
     finite&&=c.every(Number.isFinite)&&c[5]>=0;unchanged&&=[0,6,7,8,9].every(j=>Object.is(a[j],c[j]));
    }
    const candidate=new F.Fluid().setGravityMode("wasm").setHydroMode("wasm");candidate.restore({p:result.p});const end=candidate.momentum();
    let ps=0,ls=0;for(let i=0;i<n;i++){const a=p[i],b=result.p[i];ps+=a[0]*(Math.hypot(a[3],a[4])+Math.hypot(b[3],b[4]));ls+=a[0]*(Math.abs(a[1]*a[4])+Math.abs(a[2]*a[3])+Math.abs(b[1]*b[4])+Math.abs(b[2]*b[3]))}
    return {scene,n,steps:result.steps,seconds:dt*86400,adapter:gpu.name,software:gpu.software,gpuMs,cpuMs,requiredBytes,groups,finite,unchanged,impulseRms:Math.sqrt(err/Math.max(1e-100,norm)),maxPos,maxVel,maxHeat,massError:Math.abs(candidate.mass()-mass)/mass,momentumError:Math.hypot(end.x-initial.x,end.y-initial.y)/Math.max(1e-100,ps),angularError:Math.abs(end.L-initial.L)/Math.max(1e-100,ls),cpuEnergyDrift:Math.abs(f.energy()-energy)/Math.max(1e-100,Math.abs(energy)),gpuEnergyDrift:Math.abs(candidate.energy()-energy)/Math.max(1e-100,Math.abs(energy)),energyNote:"Both evaluated with CPU approximate potential; not exact direct energy"}
   }finally{gpu.dispose()}
  },{n,scene,hardware});
  console.log(JSON.stringify(result));
  assert(result.finite&&result.unchanged&&result.massError===0,"Expanded GPU state/mass gate");
  assert(result.impulseRms<.04&&result.maxPos<1e-5&&result.maxVel<2e-4&&result.maxHeat<2e-4,"Expanded GPU CPU agreement gate");
  assert(result.momentumError<1e-4&&result.angularError<5e-4,"Expanded GPU momentum gate");
  assert(result.gpuEnergyDrift<=Math.max(1e-4,1.1*result.cpuEnergyDrift),"Expanded GPU energy gate");
 }finally{await browser?.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1;server.close()});
