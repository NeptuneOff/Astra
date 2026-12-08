"use strict";
function createAcceleratedSession(W,F,GPU,Session,clock=()=>performance.now()){
 const base=Session(W,F,clock),world=base.world;let gpu=null,unavailable=null,choice="cpu",testedN=0,detail="CPU Float64",requested="auto",gpuMs=0,cpuMs=0,verified=false,perStepMs=0,comparison=null,gravityMode="direct",coarseVerified=false,residentToken=null,residentReused=false,geometryReused=false,geometryBuilds=0,uploadBytes=0;
 function stats(d){return {...d,backend:choice,backendDetail:detail,gpuMs,cpuMs,gpuAvailable:!!gpu,verified,comparison,gravityMode,gpuResident:residentReused,gpuGeometryReused:geometryReused,gpuGeometryBuilds:geometryBuilds,gpuUploadBytes:uploadBytes}}
 function resetResident(){residentToken=null;residentReused=false;geometryReused=false;geometryBuilds=0;uploadBytes=0;gpu?.invalidateResident?.()}
 function disable(reason){resetResident();try{gpu?.dispose()}catch{}gpu=null;verified=false;coarseVerified=false;unavailable=String(reason.message||reason);choice="cpu";detail=unavailable+" · CPU Float64"}
 function deadline(p,ms,onLate){let timedOut=false,timer;return Promise.race([Promise.resolve(p).then(v=>{if(timedOut)onLate?.(v);return v}),new Promise((_,reject)=>{timer=setTimeout(()=>{timedOut=true;reject(Error("Délai WebGPU dépassé"))},ms)})]).finally(()=>clearTimeout(timer))}
 async function initialize(){if(gpu||unavailable)return;try{
  gpu=await deadline(GPU.create(),8000,g=>g.dispose());const f=new F.Fluid(),R=4e-5,m=3e-6;f.add({m,r:R,x:-.5*R,y:0,vx:.002,vy:0},96,.32,null,true);f.add({m:m*.3,r:R*.55,x:.9*R,y:0,vx:-.008,vy:0},64,.25,null,true);const p=f.snapshot().p,trial=await deadline(gpu.advance(p,1e-6,1),5000);
  f.kick([],trial.days/2);f.drift(trial.days);f.kick([],trial.days/2);
  const s=GPU.pack(p);let pos=0,vel=0,heat=0;for(let i=0;i<p.length;i++){const a=f.p[i],b=trial.p[i];pos=Math.max(pos,Math.hypot(a[1]-b[1],a[2]-b[2])/s.L);vel=Math.max(vel,Math.hypot(a[3]-b[3],a[4]-b[4])/s.V);heat=Math.max(heat,Math.abs(a[5]-b[5])/(s.V*s.V))}
  if(pos>1e-5||vel>2e-4||heat>2e-4)throw Error("Autotest GPU hors tolérance");
  verified=true;detail="WebGPU validé par comparaison CPU";
 }catch(e){disable(e)}}
 function acceptable(p,q){let px=0,py=0,bx=0,by=0,scale=0,mass=0,x=0,y=0,X=0,Y=0;for(let i=0;i<p.length;i++){const a=p[i],b=q[i],m=a[0];mass+=m;x+=m*a[1];y+=m*a[2];X+=m*b[1];Y+=m*b[2];px+=m*a[3];py+=m*a[4];bx+=m*b[3];by+=m*b[4];scale+=m*(Math.hypot(a[3],a[4])+Math.hypot(b[3],b[4]))}if(Math.hypot(px-bx,py-by)>1e-4*Math.max(1e-20,scale))return false;
 x/=mass;y/=mass;X/=mass;Y/=mass;let L=0,B=0,S=0;for(let i=0;i<p.length;i++){const a=p[i],b=q[i],m=a[0],l=m*((a[1]-x)*(a[4]-py/mass)-(a[2]-y)*(a[3]-px/mass)),k=m*((b[1]-X)*(b[4]-by/mass)-(b[2]-Y)*(b[3]-bx/mass));L+=l;B+=k;S+=Math.abs(l)+Math.abs(k)}return Math.abs(L-B)<=5e-4*Math.max(1e-20,S);
 }

 async function verifyCoarse(){if(coarseVerified)return;const f=W.scene("fluidimpact",512,{seed:7,variation:.35}),p=f.snapshot().p,a=await deadline(gpu.advance(p,1e-6,1,"direct"),5000),b=await deadline(gpu.advance(p,1e-6,1,"cells"),5000);let err=0,norm=0;for(let i=0;i<p.length;i++){err+=(a.p[i][3]-b.p[i][3])**2+(a.p[i][4]-b.p[i][4])**2;norm+=(a.p[i][3]-p[i][3])**2+(a.p[i][4]-p[i][4])**2}if(!Number.isFinite(err/norm)||Math.sqrt(err/norm)>.04||!acceptable(p,b.p))throw Error("Autotest gravitation GPU par cellules hors tolérance");coarseVerified=true}
 async function gpuAdvance(d,budget){const p=world.fluid.p;if(p.length>=8192)await verifyCoarse();const days=world.reactionHorizon(d.seconds/86400),useResident=d.gpuResidency==='experimental'&&!world.chemistry.enabled,start=clock(),r=await deadline(gpu.advance(p,days,budget,'auto','auto',{resident:useResident,reuseGeometry:useResident,token:useResident?residentToken:null}),5000);if(world.chemistry.enabled&&r.days>days+1e-10)throw Error('GPU reaction boundary exceeded');gpuMs=clock()-start;perStepMs=gpuMs/Math.max(1,r.steps);if(!acceptable(p,r.p))throw Error("Contrôle d'impulsion GPU hors tolérance");return r}
 function commit(r,d){world.fluid.p=r.p;world.fluid.cache=null;world.fluid.verlet=null;world.t+=r.days;world.react();residentToken=world.fluid.p===r.p&&!world.chemistry.enabled?r.continuation:null;residentReused=!!r.resident;geometryReused=!!r.geometryReused;geometryBuilds=r.geometryBuilds??0;uploadBytes=r.uploadBytes??0;choice="gpu";gravityMode=r.gravity||"direct";detail=gpu.name+" · SPH Float32 · "+(gravityMode==="cells"?"gravité par cellules":"gravité directe");return stats(base.result(d,{steps:r.steps,advanced:r.days*86400,limited:r.days*86400<d.seconds-1e-5,ms:gpuMs},null,800))}
 return async function handle(d){
  const pref=["auto","cpu","gpu"].includes(d.backend)?d.backend:"auto";if(pref!==requested){requested=pref;testedN=0;comparison=null}
  if(d.type!=="advance"){resetResident();testedN=0;comparison=null;choice="cpu";detail=unavailable?unavailable+" · CPU Float64":"CPU Float64 · GPU au lancement";return stats(base(d))}
  if(!Number.isFinite(d.seconds)||d.seconds<=0||d.seconds>1e8)throw Error("Durée invalide");world.react();const n=world.fluid.p.length;if(pref==="cpu"||!n||n>65536||F.gravityModel==="quadrupole-experimental"){resetResident();choice="cpu";detail=F.gravityModel==="quadrupole-experimental"?"CPU Float64 · quadrupolaire expérimental":n>65536?"CPU Float64 · capacité étendue expérimentale":"CPU Float64";return stats(base(d))}
  await initialize();if(!gpu){choice="cpu";detail=unavailable+" · CPU Float64";return stats(base(d))}if(pref==="auto"&&gpu.software){choice="cpu";detail="Adaptateur logiciel · CPU Float64";return stats(base(d))}
  try{
   if(pref==="auto"&&(testedN!==n)){// Compare single full physical steps from the identical checkpoint.
    const start=clock(),trial=await gpuAdvance(d,1),trialMs=Math.max(.1,clock()-start),copy=new F.Fluid();copy.restore(world.fluid.snapshot());const cpuStart=clock(),dt=copy.step(world.reactionHorizon(d.seconds/86400));cpuMs=Math.max(.1,clock()-cpuStart);
    testedN=n;comparison={gpuMs:trialMs,cpuMs,ratio:(trial.days/trialMs)/(dt/cpuMs)};choice=comparison.ratio>1.12?"gpu":"cpu";
    if(choice==="gpu")return commit(trial,d);
    resetResident();world.fluid=copy;world.t+=dt;world.react();detail="CPU Float64 · plus rapide sur cette scène";return stats(base.result(d,{steps:1,advanced:dt*86400,limited:dt*86400<d.seconds-1e-5,ms:cpuMs}))
   }
   if(pref==="gpu"||choice==="gpu"){const budget=Math.max(1,Math.min(n>=16384?2:8,Math.trunc(d.budget)||1,Math.floor(45/Math.max(1,perStepMs))));return commit(await gpuAdvance(d,budget),d)}
   resetResident();choice="cpu";detail="CPU Float64 · sélection automatique";return stats(base(d))
  }catch(e){disable(e);return stats(base(d))}
 }
}
if(typeof module!=="undefined")module.exports=createAcceleratedSession;
if(typeof window!=="undefined")window.AstraAcceleratedSession=createAcceleratedSession;
