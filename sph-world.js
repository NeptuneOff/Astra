"use strict";
function createSPHWorld(P,F,E){
const {G,AU,DAY}=P,ME=1/332946, R=6371000/AU;
const kinds={earth:{mass:1,radius:6371,iron:.32,water:.001},moon:{mass:.0123,radius:1737,iron:.02,water:0},rock:{mass:.0001,radius:300,iron:.15,water:0},ice:{mass:.001,radius:1000,iron:0,water:.7},metal:{mass:.0003,radius:400,iron:.75,water:0,nickel:.25},carbon:{mass:.0001,radius:400,iron:.05,water:.05,carbon:.65},sulfur:{mass:.0002,radius:500,iron:0,water:0,sulfur:.6,silica:.3},silica:{mass:.0001,radius:350,iron:0,water:0,silica:1}};
const experiments={
 fluidimpact:{name:"Impact de Théia",category:"Collisions",description:"Impact géant oblique à 1,05 fois la vitesse de libération mutuelle."},
 fluidcustom:{name:"Collision personnalisée",category:"Collisions",description:"Définir les paramètres macroscopiques de deux corps."},
 fluidtide:{name:"Destruction par marées",category:"Marées",description:"Un corps léger traverse le champ d’un corps massif."},
 fluidmoon:{name:"Disque de débris",category:"Accrétion",description:"Disque de matière autour d’une planète rocheuse."},
 fluidcollapse:{name:"Effondrement gravitationnel",category:"Accrétion",description:"Nuage peu rotatif en auto-gravitation."},
 fluidbinary:{name:"Système binaire",category:"Orbites",description:"Deux corps étendus sur une orbite circulaire initiale."},
 fluidgrazing:{name:"Collision rasante",category:"Collisions",description:"Impact à 65° et 1,2 fois la vitesse de libération mutuelle."},
 fluidheadon:{name:"Impact frontal",category:"Collisions",description:"Collision frontale de deux corps rocheux de masses égales."},
 fluidring:{name:"Anneau auto-gravitant",category:"Accrétion",description:"Anneau de débris en rotation, initialement au-delà de Roche."},
 fluidtriple:{name:"Système triple hiérarchique",category:"Orbites",description:"Une paire interne et un troisième corps sur une orbite extérieure."},
 fluidspin:{name:"Rupture centrifuge",category:"Marées",description:"Corps différencié en rotation rapide, proche du seuil de rupture."},
 fluidsulfide:{name:"Formation de sulfures",category:"Chimie",description:"Contact de matières chaudes riches en fer, nickel et soufre ; chimie expérimentale activée."},
 empty:{name:"Univers vide",category:"Libre",description:"Construire un univers à partir de zéro."}
};
const scenes=Object.keys(experiments);
function chemistryState(raw={},t=0){const {enabled=false,events=0,heat=0,products=[0,0],rejected=0,last=t}=raw||{};if(!Array.isArray(products)||products.length!==2||typeof enabled!=="boolean"||!Number.isSafeInteger(events)||events<0||!Number.isSafeInteger(rejected)||rejected<0||![heat,last,...products].every(Number.isFinite)||heat<0||last<0||last>t+1e-10||!Array.isArray(products)||products.length!==2||products.some(v=>v<0))throw Error("État chimique invalide");return {enabled,events,heat,products:products.slice(),rejected,last}}

function settings(o={}){const seed=o.seed??0,variation=o.variation??0;if(!Number.isSafeInteger(seed)||seed<0||seed>4294967295||!Number.isFinite(variation)||variation<0||variation>1)throw Error("Graine ou variation invalide");return {seed,variation}}
function rng(seed){let s=seed>>>0;return ()=>{s=(s+0x6D2B79F5)|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/4294967296}}
function seedDisk(f,n,mass,inner,outer,rotation=1,host=0,stiffness=1,random=null,variation=0){
 const start=f.p.length,h=1.5*Math.sqrt((outer*outer-inner*inner)/n),m=mass/n;
 const phase=random&&variation?random()*2*Math.PI:0;for(let i=0;i<n;i++){const a=phase+i*2.399963229728653+(random&&variation?(random()-.5)*variation*.2:0),r=Math.sqrt(inner*inner+(outer*outer-inner*inner)*(i+.5+(random&&variation?(random()-.5)*variation:0))/n),v=rotation*Math.sqrt(G*(host+mass*(i+.5)/n)/Math.max(r,outer*.01))*(1+(random&&variation?(random()-.5)*variation*.08:0));f.p.push([m,r*Math.cos(a),r*Math.sin(a),-v*Math.sin(a),v*Math.cos(a),0,h,1,stiffness*G*(host+mass)/outer,1])}
 f.cache=null;f.verlet=null;const rho=f.density();for(let i=start;i<f.p.length;i++)f.p[i][7]=rho[i]
}
function recenter(f){let m=0,x=0,y=0,vx=0,vy=0;for(const p of f.p){m+=p[0];x+=p[0]*p[1];y+=p[0]*p[2];vx+=p[0]*p[3];vy+=p[0]*p[4]}if(m)for(const p of f.p){p[1]-=x/m;p[2]-=y/m;p[3]-=vx/m;p[4]-=vy/m}f.cache=null;f.verlet=null}
// Match the circular relative velocity to the actual extended-body force.
function circular(a,b){let m=0,M=0,x=0,y=0,X=0,Y=0,fx=0,fy=0;for(const p of a){m+=p[0];x+=p[0]*p[1];y+=p[0]*p[2]}for(const p of b){M+=p[0];X+=p[0]*p[1];Y+=p[0]*p[2]}x/=m;y/=m;X/=M;Y/=M;const dx=X-x,dy=Y-y,r=Math.hypot(dx,dy);if(!(r>0))throw Error("Centres orbitaux confondus");
 if(a.length*b.length<=250000){for(const p of a)for(const q of b){const u=q[1]-p[1],v=q[2]-p[2],soft=.2*(p[6]+q[6]),d2=u*u+v*v+soft*soft,k=G*p[0]*q[0]/(d2*Math.sqrt(d2));fx+=k*u;fy+=k*v}}else{
  // Use the same symmetric tree as the CPU integrator for large populations.
  // Summing forces over one group cancels its internal force by construction.
  const p=a.concat(b),ax=new Float64Array(p.length),ay=new Float64Array(p.length);F.gravity(F.tree(p),p,ax,ay,.35);for(let i=0;i<a.length;i++){fx+=p[i][0]*ax[i];fy+=p[i][0]*ay[i]}
 }
 const speed=Math.sqrt(Math.max(0,(fx*dx+fy*dy)*(1/m+1/M)));if(!(speed>0))throw Error("Orbite circulaire impossible");return {speed,r,dx,dy,m,M}
}
function scene(name,n=1024,options={}){
 if(!scenes.includes(name)||!Number.isInteger(n)||n<128||n>F.MAX)throw Error("Scénario ou résolution invalide");
 const {seed,variation}=settings(options),random=rng(seed),f=new F.Fluid(),add=(m,r,x,y,vx,vy,count,core=.32)=>f.add({m,r,x,y,vx,vy},count,core,null,true,random,variation);
 if(name==="fluidimpact"||name==="fluidcustom"){const q=E.setup({...options,...(name==="fluidimpact"?{mass:1/1.136,ratio:.136,contactAngle:45+(random()-.5)*10*variation,escapeRatio:1.05+(random()-.5)*.08*variation}: {}),count:n});f.add(q.a,q.n1,.32,null,true,random,variation);f.add(q.b,q.n2,.3,null,true,random,variation)}
 else if(name==="fluidtide"||name==="fluidbinary"){const tide=name==="fluidtide",m1=ME*(tide?8:1),m2=ME*(tide?.05:.6),r1=R*(tide?1.8:1),r2=R*(tide?.35:.85),d=(r1+r2)*(tide?1.9:4),v=Math.sqrt(G*(m1+m2)/d)*(tide?.65:1)*(1+(variation?(random()-.5)*.08*variation:0)),n1=Math.round(n*.72),f2=m2/(m1+m2);add(m1,r1,-d*f2,0,0,-v*f2,n1);add(m2,r2,d*(1-f2),0,tide?-.25*v:0,v*(1-f2),n-n1,.15);if(!tide){const q=circular(f.p.slice(0,n1),f.p.slice(n1));for(let i=0;i<f.p.length;i++)f.p[i][4]+=(q.speed-v)*(i<n1?-f2:1-f2)}}
 else if(name==="fluidmoon"){const n1=Math.round(n*.7);add(ME,R,0,0,0,0,n1);seedDisk(f,n-n1,.025*ME,2*R,6*R,1,ME,1,random,variation)}
 else if(name==="fluidcollapse"){seedDisk(f,n,ME,0,5*R,.35,0,.7,random,variation)}
 else if(name==="fluidgrazing"||name==="fluidheadon"){
  const frontal=name==="fluidheadon",q=E.setup({mass:frontal?.5:1/1.2,ratio:frontal?1:.2,radius:frontal?5057:6000,impactorRadius:frontal?5057:3500,contactAngle:frontal?0:65,escapeRatio:frontal?1.15:1.2,count:n});
  f.add(q.a,q.n1,.32,null,true,random,variation);f.add(q.b,q.n2,.22,null,true,random,variation)
 }
 else if(name==="fluidring"){const n1=Math.round(.65*n);add(ME,R,0,0,0,0,n1);seedDisk(f,n-n1,.015*ME,3.2*R,4.7*R,1,ME,1,random,variation)}
 else if(name==="fluidtriple"){
  const n1=Math.min(n-64,Math.round(.55*n)),n2=Math.max(32,Math.min(n-n1-32,Math.round(.25*n))),m1=ME,m2=.25*ME,m3=.1*ME,d=7*R,D=40*R,inner=m1+m2,v=Math.sqrt(G*inner/d),V=Math.sqrt(G*(inner+m3)/D),shift=-D*m3/(inner+m3),vy=-V*m3/(inner+m3);
  add(m1,R,shift-d*m2/inner,0,0,vy-v*m2/inner,n1);add(m2,.63*R,shift+d*m1/inner,0,0,vy+v*m1/inner,n2,.2);add(m3,.46*R,shift+D,0,0,vy+V,n-n1-n2,.12)
 }
 else if(name==="fluidspin"){const omega=1.08*Math.sqrt(G*ME/R**3);f.add({m:ME,r:R,x:0,y:0,vx:0,vy:0,matter:{spin:omega,spinExact:true}},n,.32,{iron:.27,nickel:.05,rock:.63,sulfur:.05},true,random,variation)}
 else if(name==="fluidsulfide"){
  // Two independent warm contact pairs with matched reagent packet masses.
  // This isolates both reactions without relying on numerical fragmentation.
  const counts=[Math.floor(n/4),Math.floor(n/4),Math.floor(n/4),n-3*Math.floor(n/4)];
  for(let i=0;i<2;i++){const rule=F.chemistryRules[i],n1=counts[2*i],n2=counts[2*i+1],m1=.075*ME,m2=m1*rule.ratio*n2/n1,r1=.34*R,r2=.38*R,d=.92*(r1+r2),y=(i?1:-1)*.85*R,v=.15*Math.sqrt(G*(m1+m2)/d);
   f.add({m:m1,r:r1,x:-d/2,y,vx:v,vy:0},n1,i?0:1,i?{nickel:1}:{iron:1},true,random,variation);
   f.add({m:m2,r:r2,x:d/2,y,vx:-v,vy:0},n2,0,{sulfur:1},true,random,variation)
  }
  for(const p of f.p)p[5]=(850-298.15)*({0:450,3:440,5:710}[p[9]])/(AU/DAY)**2;
 }
 recenter(f);return f
}
function validate(raw){if(!raw||typeof raw!=="object")throw Error("Sauvegarde invalide");if(raw.bodies?.length||raw.cloud?.p?.length||raw.tracers?.length)throw Error("Cette sauvegarde contient des corps non SPH. Importer une scène uniquement particulaire.");if((raw.gravityModel??"monopole")!==F.gravityModel)throw Error("Modèle gravitationnel incompatible avec cette sauvegarde");const data=raw.fluid||raw;if(!Array.isArray(data.p))throw Error("Matière SPH absente");const t=raw.t??0;if(!Number.isFinite(t)||t<0)throw Error("Temps invalide");return {version:3,...(F.gravityModel!=="monopole"?{gravityModel:F.gravityModel}:{}),t,...settings(raw),fluid:F.validate(data),chemistry:chemistryState(raw.chemistry,t),cam:raw.cam,scene:scenes.includes(raw.scene)?raw.scene:"empty"}}
function classify(f,groups=f.clusters(true,true)){const host=groups.find(q=>q.bound),out={planet:0,disk:0,escaped:0,outsideRoche:0,circularizable:0,unclassified:0,Lplanet:0,Ldisk:0,Lescaped:0,roche:0};if(!host){out.unclassified=f.mass();return out}const members=new Uint8Array(f.p.length),mu=G*host.m;for(const i of host.members)members[i]=1;out.roche=2.44*host.r;for(let i=0;i<f.p.length;i++){const p=f.p[i],x=p[1]-host.x,y=p[2]-host.y,vx=p[3]-host.vx,vy=p[4]-host.vy,r=Math.max(1e-30,Math.hypot(x,y)),j=x*vy-y*vx,E=.5*(vx*vx+vy*vy)-mu/r;if(members[i]){out.planet+=p[0];out.Lplanet+=p[0]*j}else if(E>=0){out.escaped+=p[0];out.Lescaped+=p[0]*j}else{out.disk+=p[0];out.Ldisk+=p[0]*j;const e=Math.sqrt(Math.max(0,1+2*E*j*j/(mu*mu))),peri=j*j/(mu*(1+e));if(peri>out.roche)out.outsideRoche+=p[0];if(j*j/mu>out.roche)out.circularizable+=p[0]}}return out}
class AggregateTracker{
 constructor(){this.nextId=1;this.previous=[];this.owner=new Int32Array(0);this.time=null}
 clear(){this.previous=[];this.owner=new Int32Array(0);this.time=null}
 update(p,groups,t){
  if(this.time!==null&&(t<this.time||p.length<this.owner.length))this.clear();
  const matches=[];
  for(let j=0;j<groups.length;j++){
   const g=groups[j],overlap=new Map();
   for(const i of g.members){if(i>=this.owner.length)continue;const k=this.owner[i];if(k>=0)overlap.set(k,(overlap.get(k)||0)+p[i][0])}
   for(const [k,m] of overlap){const old=this.previous[k],score=m/Math.max(old.m,g.m,1e-100);if(score>.5)matches.push({k,j,score,m})}
  }
  matches.sort((a,b)=>b.score-a.score||b.m-a.m||a.k-b.k||a.j-b.j);
  const used=new Set(),byGroup=new Map();for(const q of matches){if(used.has(q.k)||byGroup.has(q.j))continue;used.add(q.k);byGroup.set(q.j,this.previous[q.k])}
  const owner=new Int32Array(p.length);owner.fill(-1);const next=[];
  for(let j=0;j<groups.length;j++){
   const g=groups[j],old=byGroup.get(j),id=old?.id??this.nextId++,trail=old?old.trail.slice():[],last=trail[trail.length-1],point=[g.x,g.y,t];
   if(!last)trail.push(point);else if(t===last[2])trail[trail.length-1]=point;else if(Math.hypot(g.x-last[0],g.y-last[1])>=Math.max(1e-12,g.r*.015)||t-last[2]>=1/1440)trail.push(point);
   if(trail.length>256)trail.splice(0,trail.length-256);
   next.push({id,m:g.m,trail});for(const i of g.members)owner[i]=j;
  }
  this.previous=next;this.owner=owner;this.time=t;
  return groups.map(({members,...g},j)=>({...g,id:next[j].id,trail:next[j].trail}));
 }
}
const REACTION_INTERVAL=30/DAY,REACTION_EPS=1e-10;
class World{
 constructor(){this.fluid=new F.Fluid();this.t=0;this.seed=0;this.variation=0;this.initial=0;this.lastMetrics=null;this.aggregateTracker=new AggregateTracker();this.chemistry=chemistryState();this.initialChemical=0}
 reset(name,n,options={}){const f=scene(name,n,options);Object.assign(this,settings(options));this.fluid=f;this.aggregateTracker.clear();this.t=0;this.chemistry=chemistryState({enabled:options.chemistry??name==='fluidsulfide'});this.initialChemical=0;this.initial=f.energy();this.lastMetrics=null;return this}
 restore(raw){const d=validate(raw);this.fluid.restore(d.fluid);this.aggregateTracker.clear();this.t=d.t;this.seed=d.seed;this.variation=d.variation;this.chemistry=d.chemistry;this.initialChemical=this.chemistry.heat;this.initial=this.fluid.energy();this.lastMetrics=null;return this}
 snapshot(){return {version:3,...(F.gravityModel!=="monopole"?{gravityModel:F.gravityModel}:{}),t:this.t,seed:this.seed,variation:this.variation,fluid:this.fluid.snapshot(),chemistry:{...this.chemistry,products:this.chemistry.products.slice()}}}
 add(o){const {mass,radius,count,x,y,vx,vy}=o,iron=o.iron??0,water=o.water??0,composition=o.composition??{iron,water,rock:1-iron-water},fractions=F.materials.map(q=>composition[q.key]??0),total=fractions.reduce((a,b)=>a+b,0);if(![mass,radius,count,x,y,vx,vy].every(Number.isFinite)||mass<=0||mass>100||radius<1||radius>100000||!Number.isInteger(count)||count<32||fractions.some(v=>!Number.isFinite(v)||v<0)||Math.abs(total-1)>1e-8||Object.keys(composition).some(k=>!F.materials.some(q=>q.key===k)))throw Error("Paramètres de matière invalides");const f=this.fluid;if(o.orbit){const host=f.clusters(true,true).find(q=>q.bound);if(!host)throw Error("Aucun agrégat lié pour cette orbite");const rr=radius*1000/AU,d=Math.hypot(x-host.x,y-host.y),roche=2.44*rr*Math.cbrt(host.m/(mass*ME));if(d<=Math.max(host.r+rr,roche))throw Error("Orbite trop proche : collision ou marées probables. Éloigner le corps ou utiliser le vecteur manuel.");const added=new F.Fluid();added.add({m:mass*ME,r:rr,x,y,vx:0,vy:0},count,fractions[0],composition,true);if(f.p.length+count>F.MAX)throw Error("Capacité SPH atteinte");const q=circular(host.members.map(i=>f.p[i]),added.p);for(const p of added.p){p[3]+=host.vx-q.dy/q.r*q.speed;p[4]+=host.vy+q.dx/q.r*q.speed}for(const p of added.p)f.p.push(p);f.cache=null;f.verlet=null}else f.add({m:mass*ME,r:radius*1000/AU,x,y,vx,vy},count,fractions[0],composition,true);this.initial=f.energy();this.initialChemical=this.chemistry.heat;this.lastMetrics=null}
 editAggregate(o){
 const {id,mass,vx,vy,x,y}=o||{},f=this.fluid,tracker=this.aggregateTracker,oldIndex=tracker.previous.findIndex(q=>q.id===id),hasV=vx!==undefined||vy!==undefined,hasPos=x!==undefined||y!==undefined;
 if(!Number.isSafeInteger(id)||oldIndex<0||(mass!==undefined&&(!Number.isFinite(mass)||mass<1e-12||mass>100))||(hasV&&(![vx,vy].every(Number.isFinite)||Math.hypot(vx,vy)>1000))||(hasPos&&(![x,y].every(Number.isFinite)||Math.hypot(x,y)>1e12))||(mass===undefined&&!hasV&&!hasPos))throw Error("Agrégat ou paramètres invalides (masse 10⁻¹²–100 M⊕, vitesse ≤ 1000 km/s)");
 const all=f.clusters(false,true),old=tracker.previous[oldIndex];let best=null;
 for(const g of all){if(g.count<4)continue;let shared=0;for(const i of g.members)if(tracker.owner[i]===oldIndex)shared+=f.p[i][0];if(shared/Math.max(old.m,g.m)>.5){if(best)throw Error("Sélection ambiguë : choisir à nouveau l’agrégat");best=g}}
 if(!best)throw Error("L’agrégat a changé : sélectionner à nouveau");
 const scale=mass===undefined?1:mass*ME/best.m,dx=hasV?vx*1000*DAY/AU-best.vx:0,dy=hasV?vy*1000*DAY/AU-best.vy:0,tx=hasPos?x*1000/AU-best.x:0,ty=hasPos?y*1000/AU-best.y:0;
 const before=f.energy(),mom=f.momentum(),total=f.mass();
 // External sandbox edit at fixed internal geometry: scale each member's mass and reference surface density together.
 // Preserve composition, relative internal velocities, h, and thermal energy per unit mass.
 for(const i of best.members){const p=f.p[i];p[0]*=scale;p[7]*=scale;p[1]+=tx;p[2]+=ty;p[3]+=dx;p[4]+=dy}
 f.cache=null;f.verlet=null;tracker.previous[oldIndex].m*=scale;if(hasPos)tracker.previous[oldIndex].trail=[];
 const after=f.energy(),next=f.momentum();this.initial=after;this.initialChemical=this.chemistry.heat;this.lastMetrics=null;
 return {id,massBefore:total,massAfter:f.mass(),energyInjected:after-before,deltaP:[next.x-mom.x,next.y-mom.y],deltaL:next.L-mom.L}
 }
 refine(){
 const f=this.fluid,before=f.energy(),all=f.clusters(true,true),host=all.find(g=>g.bound),priority=new Float64Array(f.p.length);
 if(host){const mu=G*host.m,targetMass=.0123*host.m/128;
  for(const g of all){if(g===host||g.m>.05*host.m)continue;for(const i of g.members){const p=f.p[i],x=p[1]-host.x,y=p[2]-host.y,vx=p[3]-host.vx,vy=p[4]-host.vy,r=Math.hypot(x,y),j=x*vy-y*vx,E=.5*(vx*vx+vy*vy)-mu/Math.max(r,1e-30);
   if(r>1.5*host.r&&E<0&&j*j/mu>host.r&&p[0]>targetMass)priority[i]=Math.min(1,.3*p[0]/targetMass)
  }}
 }
 const q=f.refine([],[],256,priority);if(q.added){this.aggregateTracker.clear();q.energyJump=this.fluid.energy()-before;this.lastMetrics=null}return q}
 setChemistry(enabled){if(typeof enabled!=="boolean")throw Error("Réglage chimique invalide");this.chemistry.enabled=enabled;this.chemistry.last=this.t}
 // Do not advance past the next reaction boundary, regardless of UI batch size.
 reactionHorizon(days){const q=this.chemistry;return q.enabled?Math.min(days,Math.max(0,q.last+REACTION_INTERVAL-this.t)):days}
 react(){const q=this.chemistry,target=q.last+REACTION_INTERVAL;if(!q.enabled||this.t+REACTION_EPS<target)return null;
  // Old saves may be overdue; process once at the actual current state.
  // Normal runs use the nominal boundary (within Float32 time rounding).
  q.last=Math.abs(this.t-target)<=REACTION_EPS?target:this.t;const r=F.react(this.fluid,Math.min(64,Math.max(4,Math.ceil(this.fluid.p.length/128))));if(r.rejected)q.rejected++;if(r.events){q.events+=r.events;q.heat+=r.heat;for(let i=0;i<2;i++)q.products[i]+=r.products[i];this.lastMetrics=null}return r}
 advance(seconds,budget=8,clock=()=>0){if(!Number.isFinite(seconds)||seconds<=0||seconds>1e8)throw Error("Durée invalide");let left=seconds/DAY,steps=0,t0=clock();this.react();while(left>1e-12&&steps<budget){const dt=this.fluid.step(this.reactionHorizon(left));if(!Number.isFinite(dt)||dt<=1e-12)break;this.t+=dt;left-=dt;steps++;this.react();if(clock()-t0>=55)break}return {steps,advanced:seconds-left*DAY,limited:left*DAY>1e-5,ms:clock()-t0}}
 metrics(){const f=this.fluid,components=f.energyComponents(),energy=components.total,all=f.clusters(true,true),orbital=classify(f,all),groups=this.aggregateTracker.update(f.p,all.filter(q=>q.count>=4).slice(0,40),this.t);return {mass:f.mass(),energy,components,orbital,chemistry:{...this.chemistry,products:this.chemistry.products.slice()},drift:this.initial?(energy-this.initial-(this.chemistry.heat-this.initialChemical))/Math.abs(this.initial):0,groups,builds:f.neighbourBuilds,reuses:f.neighbourReuses,stats:f.stats||null}}
}
return {World,scene,validate,kinds,scenes,experiments,rng,settings,circular,classify,AggregateTracker}
}
if(typeof module!=="undefined"){const P=require("./physics.js"),F=require("./fluid.js"),E=require("./encounter.js");module.exports=createSPHWorld(P,F,E);module.exports.createExperimentalWorld=()=>{const fluid=F.createExperimentalFluid(),encounter=E.createExperimentalEncounter();return {fluid,world:createSPHWorld(P,fluid,encounter)}};module.exports.createExperimentalQuadrupoleWorld=(options={})=>{const fluid=F.createExperimentalQuadrupoleFluid(options),encounter=fluid.MAX>65536?E.createExperimentalEncounter():E;return {fluid,world:createSPHWorld(P,fluid,encounter)}}}
if(typeof window!=="undefined")window.AstraSPHWorld=createSPHWorld(window.AstraPhysics,window.AstraFluid,window.AstraEncounter);
