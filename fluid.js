"use strict";
function createFluid(P,K,MAX=65536,Q=null){
if(MAX!==65536&&MAX!==131072)throw Error('Unsupported experimental SPH capacity');
const {G,AU,DAY}=P,PI=Math.PI;
// Effective planar Mie-Gruneisen-like thermal closure, not calibrated phase EOS.
// Rock retains the historical coefficient. Iron/ice use bounded material-specific response.
// IDs 0–2 are immutable for backwards-compatible particle snapshots.
const materials=Object.freeze([
 {key:"iron",name:"Fer",rho:7874,stiffness:1.5,thermal:.6,color:"#d79559"},
 {key:"rock",name:"Silicates",rho:3300,stiffness:1,thermal:.4,color:"#6f9cbb"},
 {key:"water",name:"Eau / glace",rho:1000,stiffness:.65,thermal:.2,color:"#b4e4ee"},
 {key:"nickel",name:"Nickel",rho:8908,stiffness:1.65,thermal:.55,color:"#a6afb9"},
 {key:"carbon",name:"Carbone",rho:2260,stiffness:.55,thermal:.35,color:"#8e83a4"},
 {key:"sulfur",name:"Soufre",rho:2070,stiffness:.30,thermal:.28,color:"#e4c45c"},
 {key:"silica",name:"Silice",rho:2650,stiffness:.70,thermal:.38,color:"#d7bb9c"},
 {key:"fes",name:"Sulfure de fer (FeS)",rho:4610,stiffness:.82,thermal:.40,color:"#b78b49"},
 {key:"nis",name:"Sulfure de nickel (NiS)",rho:5500,stiffness:.95,thermal:.42,color:"#899a65"}
].map(Object.freeze)),thermalCoeff=k=>materials[k].thermal,thermalSound2=(q)=>{const a=thermalCoeff(q[9]);return a*(1+a)*q[5]};

// Experimental condensed-phase packet chemistry. The thermal reservoir is an
// effective sensible-energy proxy, not a phase diagram. Standard formation
// enthalpies: https://janaf.nist.gov/tables/Fe-023.html and /Ni-008.html.
const chemistryRules=Object.freeze([
 Object.freeze({a:0,b:5,product:7,ratio:32.06/55.845,heat:101671/.087905}),
 Object.freeze({a:3,b:5,product:8,ratio:32.06/58.6934,heat:87864/.0907534})
]),specificSI=(AU/DAY)**2,heatCapacity=[450,1000,4184,440,710,710,730,575,520];
function chemistryTemperature(p){return 298.15+p[5]*specificSI/heatCapacity[p[9]]}
function chemistryInventory(p){const masses=new Float64Array(materials.length);for(const q of p)masses[q[9]]+=q[0];const elements={iron:masses[0],nickel:masses[3],sulfur:masses[5]};for(const rule of chemistryRules){const m=masses[rule.product],metal=m/(1+rule.ratio);elements[rule.a===0?"iron":"nickel"]+=metal;elements.sulfur+=m-metal}return {masses:Array.from(masses),elements}}
function react(f,maxEvents=32){
 const p=f.p,n=p.length,report={events:0,products:[0,0],heat:0,rejected:false};if(n<2||!p.some(q=>q[9]===5)||!p.some(q=>q[9]===0||q[9]===3))return report;
 const eligible=new Uint8Array(n);let hotMetal=false,hotSulfur=false;for(let i=0;i<n;i++){const k=p[i][9];if((k===0||k===3||k===5)&&chemistryTemperature(p[i])>=650){eligible[i]=1;if(k===5)hotSulfur=true;else hotMetal=true}}if(!hotMetal||!hotSulfur)return report;
 const root=tree(p),nearest=new Array(n);pairs(root,p,(i,j,dx,dy,r,h)=>{if(!eligible[i]||!eligible[j]||r>.85*h)return;const a=p[i][9],b=p[j][9],metalType=a===5?b:b===5?a:-1,rule=metalType===0?chemistryRules[0]:metalType===3?chemistryRules[1]:null;if(!rule)return;const metal=a===rule.a?i:j,sulfur=metal===i?j:i,d=r/h,old=nearest[metal];if(!old||d<old.d||(d===old.d&&sulfur<old.sulfur))nearest[metal]={metal,sulfur,rule,d}});const candidates=nearest.filter(Boolean);
 if(!candidates.length)return report;
 candidates.sort((a,b)=>a.d-b.d||a.metal-b.metal||a.sulfur-b.sulfur);
 const used=new Uint8Array(n),next=p.slice(),products=[];let heat=0;
 const rho=f.density(root);
 function product(q,m,rule,index){const a=q.slice();a[0]=m;a[8]*=materials[rule.product].stiffness/materials[q[9]].stiffness;a[9]=rule.product;
  // Match stored elastic energy at the instantaneous density when stiffness changes.
  const old=Math.max(1,rho[index]/q[7]),cold=q[8]*(Math.log(old)+1/old-1);
  if(cold>0){const target=cold/a[8],fn=x=>x+Math.exp(-x)-1;let lo=0,hi=Math.max(1,target+1);for(let i=0;i<42;i++){const mid=(lo+hi)/2;if(fn(mid)>target)hi=mid;else lo=mid}a[7]=Math.max(1e-30,rho[index]*Math.exp(-(lo+hi)/2))}
  return a
 }
 for(const {metal,sulfur,rule} of candidates){if(report.events>=maxEvents)break;if(used[metal]||used[sulfur])continue;const a=p[metal],b=p[sulfur],am=Math.min(a[0],b[0]/rule.ratio),bm=am*rule.ratio;
  const ar=Math.max(0,a[0]-am),br=Math.max(0,b[0]-bm),tol=1e-12*Math.max(a[0],b[0]),splitA=ar>tol,splitB=br>tol;
  // No arbitrarily tiny fragments. A limiting reactant is exhausted; the
  // excess stays in place. Skip extreme packet ratios rather than lose mass.
  if((splitA&&ar<a[0]*.05)||(splitB&&br<b[0]*.05)||am<a[0]*.05||bm<b[0]*.05||next.length+Number(splitA)+Number(splitB)>MAX)continue;
  const pa=product(a,splitA?am:a[0],rule,metal),pb=product(b,splitB?bm:b[0],rule,sulfur);
  if(splitA){const residual=a.slice();residual[0]=ar;next[metal]=residual;next.push(pa)}else next[metal]=pa;
  if(splitB){const residual=b.slice();residual[0]=br;next[sulfur]=residual;next.push(pb)}else next[sulfur]=pb;
  const mass=pa[0]+pb[0],q=mass*rule.heat/specificSI;pa[5]+=q/mass;pb[5]+=q/mass;products.push(pa,pb);heat+=q;
  report.products[rule.product-7]+=mass;report.events++;used[metal]=used[sulfur]=1
 }
 if(!report.events)return report;
 // Positions, velocities and total mass at every site are unchanged. Splits
 // introduce a softened self-pair and alter elastic energy. Measure the
 // discretization error explicitly, correct only product heat, or reject.
 const before=f.energy();f.p=next;f.cache=null;f.verlet=null;const after=f.energy(),correction=before+heat-after,pm=products.reduce((s,q)=>s+q[0],0),du=correction/pm;
 if(!Number.isFinite(du)||Math.abs(correction)>.25*heat||products.some(q=>q[5]+du<0)){f.p=p;f.cache=null;f.verlet=null;return {events:0,products:[0,0],heat:0,rejected:true}}
 for(const q of products)q[5]+=du;
 report.heat=heat;return report
}

function validate(d){if(!d)return {p:[]};if(!Array.isArray(d.p)||d.p.length>MAX||d.p.some(p=>!Array.isArray(p)||p.length!==10||!p.every(Number.isFinite)||p[0]<=0||p[5]<0||p[6]<=0||p[7]<=0||p[8]<=0||!Number.isInteger(p[9])||p[9]<0||p[9]>=materials.length))throw Error("État SPH invalide");return {p:d.p.map(p=>p.slice())}}
function W(r,h){let q=r/h;return q>=2?0:10/(7*PI*h*h)*(q<1?1-1.5*q*q+.75*q*q*q:.25*(2-q)**3)}
function grad(r,h){let q=r/h;return q>=2||!r?0:10/(7*PI*h**3)*(q<1?-3*q+2.25*q*q:-.75*(2-q)**2)}

// Symmetric dual-tree traversal: accepted node pairs exchange equal/opposite
// forces at their mass centres. Near field and hydrodynamic neighbours stay exact.
// Flat node arena. All bounds, centres and accumulators retain Float64.
function tree(p,pool=null,columns=null){
 if(!p.length)return null;
 // Only the owning Fluid's current geometry uses this pool. Independent
 // chemistry and subset diagnostic trees still own their storage.
 const n=p.length,store=pool||{},M=columns?.m,X=columns?.x,Y=columns?.y,H=columns?.h,idBuffer=store.ids?.length===n?store.ids:new Uint32Array(n),scratch=store.scratch?.length>=n?store.scratch:new Uint32Array(n),counts=store.counts||new Uint32Array(4),cursor=store.cursor||new Uint32Array(4),ids=idBuffer;
 for(let i=0;i<n;i++)ids[i]=i;
 let cap=Math.max(16,Math.ceil(n/4),store.degree?.length||0),used=0;
 let data=store.data?.length===cap*12?store.data:new Float64Array(cap*12),ranges=store.ranges?.length===cap*2?store.ranges:new Uint32Array(cap*2),children=store.children?.length===cap*4?store.children:new Int32Array(cap*4),degree=store.degree?.length===cap?store.degree:new Uint8Array(cap);
 function grow(){cap*=2;const d=new Float64Array(cap*12),r=new Uint32Array(cap*2),c=new Int32Array(cap*4),g=new Uint8Array(cap);d.set(data);r.set(ranges);c.set(children);g.set(degree);data=d;ranges=r;children=c;degree=g}
 function build(start,end,depth=0){
  if(used===cap)grow();const a=used++,k=a*12;degree[a]=0;data[k+10]=data[k+11]=0;let m=0,x=0,y=0,hs=0,hm=0,l=Infinity,r=-Infinity,b=Infinity,t=-Infinity;
  if(columns){for(let j=start;j<end;j++){const i=ids[j],mi=M[i],xi=X[i],yi=Y[i],hi=H[i];m+=mi;x+=mi*xi;y+=mi*yi;hs+=mi*hi;hm=Math.max(hm,hi);l=Math.min(l,xi);r=Math.max(r,xi);b=Math.min(b,yi);t=Math.max(t,yi)}}else for(let j=start;j<end;j++){const q=p[ids[j]];m+=q[0];x+=q[0]*q[1];y+=q[0]*q[2];hs+=q[0]*q[6];hm=Math.max(hm,q[6]);l=Math.min(l,q[1]);r=Math.max(r,q[1]);b=Math.min(b,q[2]);t=Math.max(t,q[2])}
  const size=Math.max(r-l,t-b);data[k]=m;data[k+1]=x/m;data[k+2]=y/m;data[k+3]=hs/m;data[k+4]=hm;data[k+5]=l;data[k+6]=r;data[k+7]=b;data[k+8]=t;data[k+9]=size;ranges[a*2]=start;ranges[a*2+1]=end;
  if(end-start<=8||depth>=40||size===0)return a;
  const mx=(l+r)/2,my=(b+t)/2;counts.fill(0);
  if(columns){for(let j=start;j<end;j++){const i=ids[j];counts[(X[i]>mx?1:0)+(Y[i]>my?2:0)]++}}else for(let j=start;j<end;j++){const q=p[ids[j]];counts[(q[1]>mx?1:0)+(q[2]>my?2:0)]++}
  let off=start;for(let j=0;j<4;j++){cursor[j]=off;off+=counts[j]}
  if(columns){for(let j=start;j<end;j++){const i=ids[j],c=(X[i]>mx?1:0)+(Y[i]>my?2:0);scratch[cursor[c]++]=i}}else for(let j=start;j<end;j++){const i=ids[j],q=p[i],c=(q[1]>mx?1:0)+(q[2]>my?2:0);scratch[cursor[c]++]=i}
  ids.set(scratch.subarray(start,end),start);
  const e0=cursor[0],e1=cursor[1],e2=cursor[2];
  // Do not capture the old children array across a recursive capacity grow.
  if(start<e0){const c=build(start,e0,depth+1);children[a*4+degree[a]++]=c}
  if(e0<e1){const c=build(e0,e1,depth+1);children[a*4+degree[a]++]=c}
  if(e1<e2){const c=build(e1,e2,depth+1);children[a*4+degree[a]++]=c}
  if(e2<end){const c=build(e2,end,depth+1);children[a*4+degree[a]++]=c}
  return a
 }
 build(0,n);
 if(pool)Object.assign(pool,{ids,scratch,counts,cursor,data,ranges,children,degree});
 // Lazy compatibility view for diagnostics; hot traversals use integer nodes.
 function view(a){return {get ids(){return degree[a]?null:ids.subarray(ranges[a*2],ranges[a*2+1])},get kids(){if(!degree[a])return null;return Array.from({length:degree[a]},(_,i)=>view(children[a*4+i]))}}}
 return Object.assign(view(0),{arena:true,particleIds:ids,data,ranges,children,degree,used})
}
// Exact multiscale broad phase: union each particle's own support box,
// rather than assigning the largest smoothing length to every node member.
// Outward rounding makes this a conservative extra prune only.
function supportBounds(root,p,padding){
 if(p.length<256||(padding!==1&&padding!==1.2))return null;
 if(root.supportScale===undefined){let min=Infinity;for(const q of p)min=Math.min(min,q[6]);root.supportScale=root.data[4]/min}
 if(root.supportScale<4)return null;
 root.supportCache||=new Map();if(root.supportCache.has(padding))return root.supportCache.get(padding);
 const {particleIds:ids,ranges:r,children:c,degree:g,used}=root,out=new Float64Array(used*4);
 for(let a=used-1;a>=0;a--){let l=Infinity,rr=-Infinity,b=Infinity,t=-Infinity;
  if(g[a])for(let j=0;j<g[a];j++){const k=c[a*4+j]*4;l=Math.min(l,out[k]);rr=Math.max(rr,out[k+1]);b=Math.min(b,out[k+2]);t=Math.max(t,out[k+3])}
  else for(let j=r[a*2];j<r[a*2+1];j++){const q=p[ids[j]],x=q[1],y=q[2],h=q[6]*padding,eps=16*Number.EPSILON*Math.max(1,Math.abs(x),Math.abs(y),h);l=Math.min(l,x-h-eps);rr=Math.max(rr,x+h+eps);b=Math.min(b,y-h-eps);t=Math.max(t,y+h+eps)}
  if(![l,rr,b,t].every(Number.isFinite)){root.supportCache.set(padding,null);return null}out.set([l,rr,b,t],a*4)
 }
 root.supportCache.set(padding,out);return out
}
function pairs(root,p,fn,padding=1,options=null){
 if(!root)return 0;let count=0;const {particleIds:ids,data:d,ranges:r,children:c,degree:g}=root,support=options?.support===false?null:supportBounds(root,p,padding),stats=options?.stats;if(stats){stats.nodeVisits=0;stats.supportPrunes=0}
 function search(a,b){if(stats)stats.nodeVisits++;const ak=a*12,bk=b*12,ac=a*4,bc=b*4,ar=a*2,br=b*2;
  if(a===b){if(!g[a]){for(let i=r[ar];i<r[ar+1];i++)for(let j=i+1;j<r[ar+1];j++)visit(ids[i],ids[j])}else for(let i=0;i<g[a];i++)for(let j=i;j<g[a];j++)search(c[ac+i],c[ac+j]);return}
  const dx=Math.max(0,d[ak+5]-d[bk+6],d[bk+5]-d[ak+6]),dy=Math.max(0,d[ak+7]-d[bk+8],d[bk+7]-d[ak+8]);if(dx*dx+dy*dy>=padding*padding*(d[ak+4]+d[bk+4])**2)return;
  if(support&&(support[ac+1]<support[bc]||support[bc+1]<support[ac]||support[ac+3]<support[bc+2]||support[bc+3]<support[ac+2])){if(stats)stats.supportPrunes++;return}
  if(!g[a]&&!g[b]){for(let i=r[ar];i<r[ar+1];i++)for(let j=r[br];j<r[br+1];j++)visit(ids[i],ids[j])}else if(g[a]&&(!g[b]||d[ak+9]>=d[bk+9]))for(let k=0;k<g[a];k++)search(c[ac+k],b);else for(let k=0;k<g[b];k++)search(a,c[bc+k])
 }
 const cols=options?.columns,X=cols?.x,Y=cols?.y,H=cols?.h;
 const visit=cols?(i,j)=>{const dx=X[i]-X[j],dy=Y[i]-Y[j],r2=dx*dx+dy*dy,h=(H[i]+H[j])/2;if(r2<4*h*h*padding*padding){fn(i,j,dx,dy,Math.sqrt(r2),h);count++}}:(i,j)=>{const a=p[i],b=p[j],dx=a[1]-b[1],dy=a[2]-b[2],r2=dx*dx+dy*dy,h=(a[6]+b[6])/2;if(r2<4*h*h*padding*padding){fn(i,j,dx,dy,Math.sqrt(r2),h);count++}};search(0,0);return count
}
function gravity(root,p,ax,ay,theta=.45,columns=null){
 // The experimental factory consistently uses the same multipole model for
 // all force and potential evaluations, including independent local trees.
 if(Q&&theta>0)return Q.quadrupole(root,p,G,theta,ax,ay);
 let E=0,exact=0,approx=0;if(!root)return {E,exact,approx};const n=p.length,m=columns?.m||new Float64Array(n),x=columns?.x||new Float64Array(n),y=columns?.y||new Float64Array(n),hs=columns?.h||new Float64Array(n);if(!columns)for(let i=0;i<n;i++){const q=p[i];m[i]=q[0];x[i]=q[1];y[i]=q[2];hs[i]=q[6]}
 const {particleIds:ids,data:d,ranges:r,children:c,degree:g,used}=root;
 function pair(i,j){const dx=x[j]-x[i],dy=y[j]-y[i],soft=.2*(hs[i]+hs[j]),d2=dx*dx+dy*dy+soft*soft,rr=Math.sqrt(d2),mi=m[i],mj=m[j];E-=G*mi*mj/rr;exact++;if(ax){const f=G/(d2*rr);ax[i]+=f*mj*dx;ay[i]+=f*mj*dy;ax[j]-=f*mi*dx;ay[j]-=f*mi*dy}}
 function visit(a,b){const ak=a*12,bk=b*12,ac=a*4,bc=b*4,ar=a*2,br=b*2;
  if(a===b){if(!g[a]){for(let i=r[ar];i<r[ar+1];i++)for(let j=i+1;j<r[ar+1];j++)pair(ids[i],ids[j])}else for(let i=0;i<g[a];i++)for(let j=i;j<g[a];j++)visit(c[ac+i],c[ac+j]);return}
  const dx=d[bk+1]-d[ak+1],dy=d[bk+2]-d[ak+2],d2=dx*dx+dy*dy,size=d[ak+9]+d[bk+9];
  if(theta>0&&d2>0&&size*size<theta*theta*d2&&d2>4*(d[ak+4]+d[bk+4])**2){const soft=.2*(d[ak+3]+d[bk+3]),s2=d2+soft*soft,rr=Math.sqrt(s2);E-=G*d[ak]*d[bk]/rr;approx++;if(ax){const f=G/(s2*rr);d[ak+10]+=f*d[bk]*dx;d[ak+11]+=f*d[bk]*dy;d[bk+10]-=f*d[ak]*dx;d[bk+11]-=f*d[ak]*dy}return}
  if(!g[a]&&!g[b]){for(let i=r[ar];i<r[ar+1];i++)for(let j=r[br];j<r[br+1];j++)pair(ids[i],ids[j])}else if(g[a]&&(!g[b]||d[ak+9]>=d[bk+9]))for(let k=0;k<g[a];k++)visit(c[ac+k],b);else for(let k=0;k<g[b];k++)visit(a,c[bc+k])
 }
 if(ax)for(let a=0;a<used;a++){d[a*12+10]=0;d[a*12+11]=0}visit(0,0);
 if(ax){function spread(a,x,y){x+=d[a*12+10];y+=d[a*12+11];if(!g[a])for(let i=r[a*2];i<r[a*2+1];i++){ax[ids[i]]+=x;ay[ids[i]]+=y}else for(let k=0;k<g[a];k++)spread(c[a*4+k],x,y)}spread(0,0,0)}return {E,exact,approx}
}

function unpack(data){if(!(data instanceof Float64Array)||data.length%10||data.length/10>MAX)throw Error("Buffer SPH invalide");const p=[];for(let i=0;i<data.length;i+=10)p.push(Array.from(data.subarray(i,i+10)));return {p}}
class Fluid{
constructor(){this.p=[];this.cache=null;this.verlet=null;this.neighbourBuilds=0;this.neighbourReuses=0;this.geometryBuffer=null;this.geometryIds=null;this.kernelBuffer=null;this.scratchBuffers=new Map();this.treePool={};this.verletPool={};this.clusterPool={};this.hydroMode='auto';this.hydroBackend='js';this.hydroTrials=new Map();this.hydroKernel=null;this.hydroUnavailable=false;this.shearUnavailable=false;this.shearTrials=new Map();this.shearBackend='js';this.gravityMode='auto';this.gravityBackend='js';this.gravityTrials=new Map();this.gravityKernel=null;this.gravityUnavailable=false}
setHydroMode(mode){if(!['auto','js','wasm','scalar'].includes(mode))throw Error('Invalid hydro backend');this.hydroMode=mode;this.hydroTrials.clear();this.shearTrials.clear();if(mode==='js')this.hydroKernel=null;return this}
setGravityMode(mode){if(!['auto','js','wasm'].includes(mode))throw Error('Invalid gravity backend');this.gravityMode=mode;this.gravityTrials.clear();if(mode==='js')this.gravityKernel=null;return this}
evaluateGravity(c,theta,ax,ay){
 if(Q&&theta>0){
  this.gravityBackend='quadrupole-js';
  if(c.root&&this.gravityMode!=='js'&&Q.createQuadrupole&&!this.gravityUnavailable){
   try{this.gravityKernel||=Q.createQuadrupole();const result=this.gravityKernel.run(c.root,c.columns,ax,ay,G,theta);this.gravityBackend='quadrupole-wasm';return result}
   catch(e){this.gravityUnavailable=true;this.gravityKernel=null}
  }
  // Fallback changes implementation only, never the physical model.
  return gravity(c.root,this.p,ax,ay,theta,c.columns)
 }
 const js=()=>gravity(c.root,this.p,ax,ay,theta,c.columns);this.gravityBackend='js';
 const n=this.p.length,forced=this.gravityMode==='wasm';
 // The shipped gravity binary now uses uint64 interaction counters.
 if(!c.root||!K?.createGravity||this.gravityUnavailable||(!forced&&(this.gravityMode!=='auto'||n<512||typeof performance==='undefined')))return js();
 const key=theta+':'+Math.floor(Math.log2(n)),trial=this.gravityTrials.get(key)||{runs:0,js:[],wasm:[],choice:null};
 const compiled=(a,b,commit)=>{this.gravityKernel||=K.createGravity();return this.gravityKernel.run(c.root,c.columns,a,b,G,theta,commit)};
 if(forced||trial.choice==='wasm'){try{const result=compiled(ax,ay,true);this.gravityBackend='wasm';return result}catch(e){this.gravityUnavailable=true;this.gravityKernel=null;return js()}}
 if(trial.choice==='js')return js();
 const a=ax.slice(),b=ay.slice(),start=performance.now(),reference=js(),jsMs=performance.now()-start;
 try{const t=performance.now(),candidate=compiled(a,b,false),wasmMs=performance.now()-t;
  if(!Object.is(reference.E,candidate.E)||reference.exact!==candidate.exact||reference.approx!==candidate.approx||!a.every((v,i)=>Object.is(v,ax[i])&&Object.is(b[i],ay[i])))throw Error('Gravity backend mismatch');
  if(trial.runs++){trial.js.push(jsMs);trial.wasm.push(wasmMs)}
  if(trial.js.length>=3){const median=a=>a.slice().sort((x,y)=>x-y)[1];trial.choice=median(trial.js)>0&&median(trial.wasm)<median(trial.js)*.8?'wasm':'js'}
 }catch(e){this.gravityUnavailable=true;this.gravityKernel=null;trial.choice='js'}
 if(this.gravityTrials.size>=32&&!this.gravityTrials.has(key))this.gravityTrials.clear();this.gravityTrials.set(key,trial);
 if(trial.choice==='js'&&![...this.gravityTrials.values()].some(t=>t.choice==='wasm'))this.gravityKernel=null;
 return reference
}
// Geometry-owned Float64 columns: refreshed at every spatial invalidation.
// Never use them for a different particle subset or after drift.
gravityColumns(){const p=this.p,n=p.length,m=this.scratch('gravityMass',n),x=this.scratch('gravityX',n),y=this.scratch('gravityY',n),h=this.scratch('gravityH',n);for(let i=0;i<n;i++){const q=p[i];m[i]=q[0];x[i]=q[1];y[i]=q[2];h[i]=q[6]}return {m,x,y,h}}
// Dynamic columns are refreshed once per force evaluation, not once per spatial epoch.
velocityColumns(){const p=this.p,n=p.length,vx=this.scratch('velocityX',n),vy=this.scratch('velocityY',n),cs=this.scratch('velocityCS2',n);for(let i=0;i<n;i++){const q=p[i];vx[i]=q[3];vy[i]=q[4];cs[i]=q[8]}return {vx,vy,cs}}
// Scratch arrays never escape through the public force/limiter results.
scratch(name,n,zero=false){let a=this.scratchBuffers.get(name);if(!a||a.length<n){a=new Float64Array(Math.min(MAX,Math.max(n,64,(a?.length||0)*2)));this.scratchBuffers.set(name,a)}if(zero)a.fill(0,0,n);return a.length===n?a:a.subarray(0,n)}
clear(){this.p=[];this.cache=null;this.verlet=null}
restore(d,owned=false){this.p=owned?d.p:validate(d).p;this.cache=null;this.verlet=null}
snapshot(){return {p:this.p.map(p=>p.slice())}}
pack(){const data=new Float64Array(this.p.length*10);for(let i=0;i<this.p.length;i++)data.set(this.p[i],i*10);return data}

mass(){return this.p.reduce((s,p)=>s+p[0],0)}
momentum(){let x=0,y=0,L=0;for(const p of this.p){x+=p[0]*p[3];y+=p[0]*p[4];L+=p[0]*(p[1]*p[4]-p[2]*p[3])}return {x,y,L}}
density(root=tree(this.p)){const p=this.p,rho=new Float64Array(p.length);for(let i=0;i<p.length;i++)rho[i]=p[i][0]*W(0,p[i][6]);pairs(root,p,(i,j,dx,dy,r,h)=>{const w=W(r,h);rho[i]+=p[j][0]*w;rho[j]+=p[i][0]*w});return rho}
add(b,count=512,core=.32,composition=null,balance=false,random=null,variation=0){
 if(!Number.isInteger(count)||count<32||this.p.length+count>MAX||!Number.isFinite(core)||core<0||core>1||![b.m,b.r,b.x,b.y,b.vx,b.vy].every(Number.isFinite)||b.m<=0||b.r<=0)throw Error("Paramètres SPH invalides");
 const fractions=composition?materials.map(q=>composition[q.key]??0):materials.map((q,i)=>i===0?core:i===1?1-core:0),sum=fractions.reduce((s,v)=>s+v,0);if(!(sum>0)||fractions.some(v=>!Number.isFinite(v)||v<0)||composition?.gas>1e-8)throw Error("Composition SPH solide invalide");
 const layers=fractions.map((f,k)=>({k,f:f/sum,area:f/materials[k].rho,n:0})).filter(q=>q.f>0).sort((a,b)=>materials[b.k].rho-materials[a.k].rho),areaTotal=layers.reduce((s,q)=>s+q.area,0);
 let left=count;for(let i=0;i<layers.length;i++){const q=layers[i];q.area/=areaTotal;q.n=i===layers.length-1?left:Math.max(1,Math.min(left-(layers.length-i-1),Math.round(q.area*count)));left-=q.n}
 const start=this.p.length,R=b.r,h=1.8*R/Math.sqrt(count),cs2=8*G*b.m/R,spin=b.matter?.spin||0,local=[];const phase=random&&variation>0?random()*2*PI:0;let area0=0,index=0;for(const layer of layers){for(let i=0;i<layer.n;i++){const a=phase+index++*2.399963229728653+(random&&variation>0?(random()-.5)*variation*2*h/Math.max(R*.1,R*Math.sqrt(area0+layer.area*(i+.5)/layer.n)):0),f=(i+.5+(random&&variation>0?(random()-.5)*variation:0))/layer.n,rad=R*Math.sqrt(area0+layer.area*f),x=rad*Math.cos(a),y=rad*Math.sin(a),m=b.m*layer.f/layer.n;local.push([m,b.x+x,b.y+y,b.vx-spin*y,b.vy+spin*x,0,h,1,cs2*materials[layer.k].stiffness,layer.k])}area0+=layer.area}
 let x=0,y=0;for(const p of local){x+=p[0]*(p[1]-b.x);y+=p[0]*(p[2]-b.y)}let I=0;for(const p of local){p[1]-=x/b.m;p[2]-=y/b.m;I+=p[0]*((p[1]-b.x)**2+(p[2]-b.y)**2)}const omega=b.matter?.spinExact?spin:I?spin*.4*b.m*R*R/I:0;for(const p of local){p[3]=b.vx-omega*(p[2]-b.y);p[4]=b.vy+omega*(p[1]-b.x)}
 const isolated=new Fluid();isolated.p=local;const rho=isolated.density();for(const q of local)this.p.push(q);this.cache=null;for(let i=start;i<this.p.length;i++){const p=this.p[i],f=Math.min(1,((p[1]-b.x)**2+(p[2]-b.y)**2)/R**2),over=.55*G*b.m/R*(1-f)/p[8];p[7]=Math.max(1e-30,rho[i-start]/(1+over))}if(balance)this.balance(start);return count
}

// Initialize a cold, nonrotating pressure profile from the actual softened
// gravity of the discretization. Accept only if the discrete force residual improves.
balance(start=0,end=this.p.length){
 const local=new Fluid();local.p=this.p.slice(start,end);const p=local.p,n=p.length;if(n<32)return null;
 let m=0,x=0,y=0,vx=0,vy=0;for(const q of p){m+=q[0];x+=q[0]*q[1];y+=q[0]*q[2];vx+=q[0]*q[3];vy+=q[0]*q[4]}x/=m;y/=m;vx/=m;vy/=m;
 let R=0,I=0,L=0;const rs=p.map(q=>{const dx=q[1]-x,dy=q[2]-y,r=Math.hypot(dx,dy);R=Math.max(R,r+q[6]*.5);I+=q[0]*r*r;L+=q[0]*(dx*(q[4]-vy)-dy*(q[3]-vx));return r});const omega=I?L/I:0,theta=n<=256?0:.45,c=local.geometry(theta),g=c.grav.get(theta),bins=Math.max(8,Math.min(48,Math.round(Math.sqrt(n)))),dr=R/bins,rho=new Float64Array(bins),acc=new Float64Array(bins),weight=new Float64Array(bins),pressure=new Float64Array(bins+1),ref=p.map(q=>q[7]);
 for(let i=0;i<n;i++){const q=p[i],r=rs[i],k=Math.min(bins-1,Math.floor(r/dr)),inward=r?-(g.ax[i]*(q[1]-x)+g.ay[i]*(q[2]-y))/r:0;rho[k]+=q[0]*c.rho[i];acc[k]+=q[0]*Math.max(0,inward-omega*omega*r);weight[k]+=q[0]}
 for(let k=0;k<bins;k++)if(weight[k]){rho[k]/=weight[k];acc[k]/=weight[k]}for(let k=0;k<bins;k++){if(!weight[k]){let j=k-1;while(j>=0&&!weight[j])j--;let l=k+1;while(l<bins&&!weight[l])l++;const z=j>=0?j:Math.min(bins-1,l);if(weight[z]){rho[k]=rho[z];acc[k]=acc[z]}}}
 for(let k=bins-1;k>=0;k--)pressure[k]=pressure[k+1]+rho[k]*acc[k]*dr;
 const target=p.map((q,i)=>{const u=Math.min(bins-1e-10,rs[i]/dr),k=Math.floor(u),f=u-k,P0=pressure[k]*(1-f)+pressure[k+1]*f;return Math.max(.15*c.rho[i],c.rho[i]-P0/q[8])});
 const score=()=>{const f=local.forces([],theta);let sum=0;for(let i=0;i<n;i++){const q=p[i],ax=f.ax[i]+omega*omega*(q[1]-x),ay=f.ay[i]+omega*omega*(q[2]-y);sum+=q[0]*(ax*ax+ay*ay)}return Math.sqrt(sum/m)};
 const before=score();let best=before,blend=0;for(const a of [.25,.5,.75,1]){for(let i=0;i<n;i++)p[i][7]=ref[i]*(1-a)+target[i]*a;const e=score();if(Number.isFinite(e)&&e<best){best=e;blend=a}}
 for(let i=0;i<n;i++)p[i][7]=ref[i]*(1-blend)+target[i]*blend;
// Improve the discrete equilibrium by minimizing the actual acceleration residual
// over non-negative cold pressure coefficients, keeping geometry/mass/velocities fixed.
const preFit=p.map(q=>q[7]),coef=new Float64Array(n),cap=new Float64Array(n),ax=new Float64Array(n),ay=new Float64Array(n),gradP=new Float64Array(n),dxP=new Float64Array(n),dyP=new Float64Array(n);
for(let i=0;i<n;i++){coef[i]=p[i][8]*Math.max(0,c.rho[i]-p[i][7])/(c.rho[i]**2);cap[i]=.6*p[i][8]/c.rho[i]}
const each=fn=>{if(c.neighbours){const q=c.neighbours;for(let k=0,j=0;k<q.length;k+=4,j+=2)fn(c.indices[j],c.indices[j+1],q[k],q[k+1],c.kernels[j])}else pairs(c.root,p,(i,j,x,y,r,h)=>fn(i,j,x,y,r?grad(r,h)/r:0))};
const apply=(v,X,Y,base)=>{X.fill(0);Y.fill(0);if(base)for(let i=0;i<n;i++){X[i]=g.ax[i]+omega*omega*(p[i][1]-x);Y[i]=g.ay[i]+omega*omega*(p[i][2]-y)}each((i,j,dx,dy,k)=>{const a=-(v[i]+v[j])*k,mi=p[i][0],mj=p[j][0];X[i]+=mj*a*dx;Y[i]+=mj*a*dy;X[j]-=mi*a*dx;Y[j]-=mi*a*dy})};
let fit=best;let scale=1e-30;for(const v of coef)scale=Math.max(scale,v);for(let it=0;it<10;it++){apply(coef,ax,ay,true);gradP.fill(0);each((i,j,dx,dy,k)=>{const z=-p[i][0]*p[j][0]*k*((ax[i]-ax[j])*dx+(ay[i]-ay[j])*dy);gradP[i]+=z;gradP[j]+=z});let norm=0;for(let i=0;i<n;i++){if((coef[i]<=0&&gradP[i]>0)||(coef[i]>=cap[i]&&gradP[i]<0))gradP[i]=0;norm=Math.max(norm,Math.abs(gradP[i]))}if(!norm)break;for(let i=0;i<n;i++)gradP[i]/=norm;apply(gradP,dxP,dyP,false);let dot=0,den=0;for(let i=0;i<n;i++){dot+=p[i][0]*(ax[i]*dxP[i]+ay[i]*dyP[i]);den+=p[i][0]*(dxP[i]**2+dyP[i]**2)}if(!(dot>0&&den>0))break;const alpha=Math.min(dot/den,scale);for(let i=0;i<n;i++)coef[i]=Math.max(0,Math.min(cap[i],coef[i]-alpha*gradP[i]))}
for(let i=0;i<n;i++)p[i][7]=Math.max(.4*c.rho[i],c.rho[i]-coef[i]*c.rho[i]**2/p[i][8]);fit=score();if(!Number.isFinite(fit)||fit>=best){for(let i=0;i<n;i++)p[i][7]=preFit[i];fit=best}this.cache=null;return {before,after:fit,blend}
}
// Buffered neighbour candidates: rebuild before any particle can cross its skin.
// Actual support tests and kernel evaluation always use current positions.
visitNeighbours(root,fn,columns=null){const p=this.p,n=p.length,cols=columns||this.gravityColumns(),X=cols.x,Y=cols.y,H=cols.h;let v=this.verlet,valid=!!v&&v.p===p&&v.ref.length===n*3;if(valid){for(let i=0;i<n;i++){const k=i*3,dx=X[i]-v.ref[k],dy=Y[i]-v.ref[k+1];if(H[i]!==v.ref[k+2]||dx*dx+dy*dy>(.18*H[i])**2){valid=false;break}}}if(!valid){const idCap=Math.min(4000000,Math.max(1000000,n*100));const capacity=Math.min(idCap,Math.max(64,n*48));let ids=this.verletPool.ids?.length>=capacity?this.verletPool.ids:new Int32Array(capacity),used=0;this.verletPool.ids=ids;pairs(root,p,(i,j)=>{if(ids){if(used+2>idCap){ids=null;return}if(used+2>ids.length){const next=new Int32Array(Math.min(idCap,ids.length*2));next.set(ids);this.verletPool.ids=ids=next}ids[used++]=i;ids[used++]=j}},1.2,{columns:cols});if(!ids){this.verlet=null;return pairs(root,p,fn,1,{columns:cols})}const storage=this.verletPool.ref?.length>=n*3?this.verletPool.ref:new Float64Array(Math.max(n*3,Math.min(MAX*3,(this.verletPool.ref?.length||0)*2)));this.verletPool.ref=storage;const ref=storage.subarray(0,n*3);for(let i=0;i<n;i++){ref[i*3]=X[i];ref[i*3+1]=Y[i];ref[i*3+2]=H[i]}v=this.verlet={p,ref,ids:ids.subarray(0,used)};this.neighbourBuilds++}else this.neighbourReuses++;let count=0;const ids=v.ids;for(let k=0;k<ids.length;k+=2){const i=ids[k],j=ids[k+1],dx=X[i]-X[j],dy=Y[i]-Y[j],r2=dx*dx+dy*dy,h=(H[i]+H[j])*.5;if(r2<4*h*h){fn(i,j,dx,dy,Math.sqrt(r2),h);count++}}return count}
geometry(theta){const p=this.p,n=p.length;if(!this.cache||this.cache.p!==p){
 const columns=this.gravityColumns(),root=tree(p,this.treePool,columns),rho=new Float64Array(n);for(let i=0;i<n;i++)rho[i]=columns.m[i]*W(0,columns.h[i]);
 // Preserve pair order and Float64 geometry; only integral indices use Uint32.
 const pairCap=Math.min(1200000,Math.max(300000,n*40)),capacity=Math.min(pairCap,Math.max(16,n*20));
 let data=this.geometryBuffer?.length>=capacity*4?this.geometryBuffer:new Float64Array(capacity*4);
 let ids=this.geometryIds?.length===data.length/2?this.geometryIds:new Uint32Array(data.length/2);
 this.geometryBuffer=data;this.geometryIds=ids;let used=0,packed=true;
 const count=this.visitNeighbours(root,(i,j,dx,dy,r,h)=>{const w=W(r,h);rho[i]+=columns.m[j]*w;rho[j]+=columns.m[i]*w;
  if(!packed)return;if(used>=pairCap){packed=false;return}
  if(used*4>=data.length){const cap=Math.min(pairCap,data.length/2),next=new Float64Array(cap*4),nextIds=new Uint32Array(cap*2);next.set(data);nextIds.set(ids);this.geometryBuffer=data=next;this.geometryIds=ids=nextIds}
  const k=used*4,jj=used*2;ids[jj]=i;ids[jj+1]=j;data[k]=dx;data[k+1]=dy;data[k+2]=r;data[k+3]=h;used++;
 },columns);
 const neighbours=packed?data.subarray(0,used*4):null,indices=packed?ids.subarray(0,used*2):null,kernels=packed?(this.kernelBuffer?.length>=count*2?this.kernelBuffer:this.kernelBuffer=new Float64Array(Math.max(count*2,Math.ceil(count*2*1.25)))).subarray(0,count*2):null;
 if(neighbours)for(let k=0,j=0;k<neighbours.length;k+=4,j+=2){const r=neighbours[k+2],h=neighbours[k+3];kernels[j]=r?grad(r,h)/r:0;kernels[j+1]=h/(r*r+.01*h*h)}
 this.cache={p,root,rho,neighbours,indices,kernels,count,columns,grav:new Map()}
 }const c=this.cache;if(!c.grav.has(theta)){const ax=new Float64Array(n),ay=new Float64Array(n),stats=this.evaluateGravity(c,theta,ax,ay);c.grav.clear();c.grav.set(theta,{ax,ay,stats})}return c}
// Balsara limiter: artificial viscosity acts on compression, not orbital shear.
shearLimiter(c,signal=null,sound=null,internal=false,velocity=null){const p=this.p,n=p.length,div=this.scratch('div',n,true),curl=this.scratch('curl',n,true),f=internal?this.scratch('stepLimiter',n):new Float64Array(n),rho=c.rho,M=c.columns.m,v=velocity||this.velocityColumns(),{vx:VX,vy:VY}=v;
 const visit=(i,j,dx,dy,r,h,g=r?grad(r,h)/r:0)=>{if(!r)return;const vx=VX[j]-VX[i],vy=VY[j]-VY[i],d=(vx*dx+vy*dy)*g,z=(vy*dx-vx*dy)*g;div[i]+=M[j]*d;div[j]+=M[i]*d;curl[i]+=M[j]*z;curl[j]+=M[i]*z;if(signal){const s=.5*(sound[i]+sound[j])+1.5*Math.max(0,(vx*dx+vy*dy)/r);signal[i]=Math.max(signal[i],s);signal[j]=Math.max(signal[j],s)}};
 const jsPairs=()=>{if(c.neighbours){const q=c.neighbours;for(let k=0,j=0;k<q.length;k+=4,j+=2)visit(c.indices[j],c.indices[j+1],q[k],q[k+1],q[k+2],q[k+3],c.kernels[j])}else pairs(c.root,p,visit);};
 this.shearBackend='js';
 const forced=this.hydroMode==='wasm'||this.hydroMode==='scalar',baseKey=Math.floor(Math.log2(n||1))+':'+Math.floor(Math.log2(c.count||1)),key=baseKey+':'+Number(!!signal);
 const eligible=c.neighbours&&K?.createHydro&&!this.hydroUnavailable&&!this.shearUnavailable&&(forced||(this.hydroMode==='auto'&&this.hydroTrials.get(baseKey)?.choice==='wasm'&&typeof performance!=='undefined'));
 if(eligible){
  const trial=this.shearTrials.get(key)||{runs:0,js:[],wasm:[],choice:null};
  const compiled=(d,z,s)=>{this.hydroKernel||=K.createHydro();this.hydroKernel.shear(c,p,sound,s,d,z,v)};
  if(forced||trial.choice==='wasm'){
   try{compiled(div,curl,signal);this.shearBackend='wasm'}catch(e){this.shearUnavailable=true;jsPairs()}
  }else if(trial.choice==='js'){jsPairs()}
  else{
   const d=div.slice(),z=curl.slice(),s=signal?.slice(),start=performance.now();jsPairs();const jsMs=performance.now()-start;
   try{const t=performance.now();compiled(d,z,s);const wasmMs=performance.now()-t;
    if(!d.every((v,i)=>Object.is(v,div[i])&&Object.is(z[i],curl[i])&&(!s||Object.is(s[i],signal[i]))))throw Error('Shear backend mismatch');
    if(trial.runs++){trial.js.push(jsMs);trial.wasm.push(wasmMs)}
    if(trial.js.length>=3){const median=a=>a.slice().sort((x,y)=>x-y)[1];trial.choice=median(trial.js)>0&&median(trial.wasm)<median(trial.js)*.85?'wasm':'js'}
   }catch(e){this.shearUnavailable=true;trial.choice='js'}
   if(this.shearTrials.size>=32&&!this.shearTrials.has(key))this.shearTrials.clear();this.shearTrials.set(key,trial);
  }
 }else jsPairs();
 for(let i=0;i<n;i++){const a=p[i],d=Math.abs(div[i]),z=Math.abs(curl[i]);f[i]=d/(d+z+1e-4*rho[i]*(sound?sound[i]:Math.sqrt(a[8]+thermalSound2(a)))/a[6])}return f}
forces(bodies=[],theta=this.p.length<=256?0:.45,precomputedLimiter=null,internal=false,velocity=null){const p=this.p,n=p.length,c=this.geometry(theta),{root,rho}=c,g0=c.grav.get(theta),ax=internal?this.scratch('stepAx',n):g0.ax.slice(),ay=internal?this.scratch('stepAy',n):g0.ay.slice(),du=internal?this.scratch('stepDu',n,true):new Float64Array(n),pressure=this.scratch('pressure',n),thermalPressure=this.scratch('thermalPressure',n),thermalSound=this.scratch('thermalSound',n),ba=bodies.map(()=>({x:0,y:0})),stats={...g0.stats,neighbours:c.count,neighbourBuilds:this.neighbourBuilds,neighbourReuses:this.neighbourReuses};
if(internal){ax.set(g0.ax);ay.set(g0.ay)}
for(let i=0;i<n;i++){const q=p[i],inv=1/rho[i];thermalSound[i]=thermalSound2(q);thermalPressure[i]=thermalCoeff(q[9])*q[5]*inv;pressure[i]=q[8]*Math.max(0,rho[i]-q[7])*inv*inv+thermalPressure[i]}
const v=velocity||this.velocityColumns(),{vx:VX,vy:VY,cs:CS}=v,M=c.columns.m;
const limiter=precomputedLimiter||this.shearLimiter(c,null,null,internal,v);
const hydroPair=(i,j,dx,dy,r,h,g=r?grad(r,h)/r:0,muf=h/(r*r+.01*h*h))=>{if(!r)return;const vx=VX[i]-VX[j],vy=VY[i]-VY[j],dot=vx*dx+vy*dy,mu=dot*muf,vis=dot<0?(-Math.sqrt(Math.max(CS[i],CS[j])+Math.max(thermalSound[i],thermalSound[j]))*mu+2*mu*mu)/((rho[i]+rho[j])/2)*.5*(limiter[i]+limiter[j]):0,f=-(pressure[i]+pressure[j]+vis)*g,thermal=-(thermalPressure[i]+thermalPressure[j]+vis)*g,work=-.5*thermal*dot;du[i]+=M[j]*work;du[j]+=M[i]*work;ax[i]+=M[j]*f*dx;ay[i]+=M[j]*f*dy;ax[j]-=M[i]*f*dx;ay[j]-=M[i]*f*dy};const jsHydro=()=>{if(c.neighbours){const q=c.neighbours;for(let k=0,j=0;k<q.length;k+=4,j+=2)hydroPair(c.indices[j],c.indices[j+1],q[k],q[k+1],q[k+2],q[k+3],c.kernels[j],c.kernels[j+1])}else pairs(root,p,hydroPair);};
this.hydroBackend='js';
const forced=this.hydroMode==='wasm'||this.hydroMode==='scalar',eligible=c.neighbours&&K?.createHydro&&!this.hydroUnavailable&&(forced||(this.hydroMode==='auto'&&n>=2048&&c.count>=8192&&typeof performance!=='undefined'));
if(eligible){
 const key=Math.floor(Math.log2(n))+':'+Math.floor(Math.log2(c.count||1)),trial=this.hydroTrials.get(key)||{runs:0,js:[],wasm:[],choice:null};
 const compiled=(a,b,u)=>{this.hydroKernel||=K.createHydro();this.hydroKernel.run(c,p,pressure,thermalPressure,thermalSound,limiter,a,b,u,this.hydroMode==='scalar'?'scalar':'simd',v)};
 if(forced||trial.choice==='wasm'){
  try{compiled(ax,ay,du);this.hydroBackend=this.hydroMode==='scalar'?'wasm-scalar':'wasm-simd'}catch(e){this.hydroUnavailable=true;this.hydroKernel=null;jsHydro()}
 }else if(trial.choice==='js'){jsHydro()}
 else{
  // Preserve authoritative JS outputs. First sample warms up, then compare
  // three measured executions, including geometry transfer and output checks.
  const a=ax.slice(),b=ay.slice(),u=du.slice(),start=performance.now();jsHydro();const jsMs=performance.now()-start;
  try{const t=performance.now();compiled(a,b,u);const wasmMs=performance.now()-t;
   if(!a.every((v,i)=>Object.is(v,ax[i])&&Object.is(b[i],ay[i])&&Object.is(u[i],du[i])))throw Error('Hydro backend mismatch');
   if(trial.runs++){trial.js.push(jsMs);trial.wasm.push(wasmMs)}
   if(trial.js.length>=3){const median=a=>a.slice().sort((x,y)=>x-y)[1];trial.choice=median(trial.js)>0&&median(trial.wasm)<median(trial.js)*.8?'wasm':'js'}
  }catch(e){this.hydroUnavailable=true;this.hydroKernel=null;trial.choice='js'}
  if(this.hydroTrials.size>=32&&!this.hydroTrials.has(key))this.hydroTrials.clear();this.hydroTrials.set(key,trial);
  if(trial.choice==='js'&&![...this.hydroTrials.values()].some(t=>t.choice==='wasm'))this.hydroKernel=null;
 }
}else jsHydro();
for(let i=0;i<n;i++){const a=p[i];for(let j=0;j<bodies.length;j++){const b=bodies[j],dx=b.x-a[1],dy=b.y-a[2],soft=Math.max(b.r,a[6]*.4),f=G/Math.pow(dx*dx+dy*dy+soft*soft,1.5);ax[i]+=b.m*f*dx;ay[i]+=b.m*f*dy;ba[j].x-=a[0]*f*dx;ba[j].y-=a[0]*f*dy}}this.stats=stats;return {ax,ay,du,rho,ba,stats}}
limit(bodies,max,prepare=false,internal=false){let h=max;if(!this.p.length)return h;const p=this.p,c=this.geometry(p.length<=256?0:.45),signal=this.scratch('signal',p.length),sound=this.scratch('sound',p.length),theta=p.length<=256?0:.45;for(let i=0;i<p.length;i++)signal[i]=sound[i]=Math.sqrt(p[i][8]+thermalSound2(p[i]));const v=this.velocityColumns(),limiter=this.shearLimiter(c,signal,sound,internal,v),g=this.forces(bodies,theta,limiter,internal,v);if(prepare)this.preparedForces=g;
 for(let i=0;i<p.length;i++){const q=p[i];h=Math.min(h,.12*q[6]/Math.max(signal[i],1e-30),.12*Math.sqrt(q[6]/Math.max(1e-30,Math.hypot(g.ax[i],g.ay[i]))));for(const b of bodies){const r=Math.max(b.r,q[6],Math.hypot(b.x-q[1],b.y-q[2])),v=Math.hypot(b.vx-q[3],b.vy-q[4]);h=Math.min(h,.06*Math.sqrt(r**3/(G*b.m)),v?.08*r/v:Infinity)}}return h}

kick(bodies,dt,limiter=null,prepared=null,internal=false){if(!this.p.length)return;const f=prepared||this.forces(bodies,undefined,limiter,internal);for(let i=0;i<this.p.length;i++){const p=this.p[i];p[3]+=f.ax[i]*dt;p[4]+=f.ay[i]*dt;p[5]=Math.max(0,p[5]+f.du[i]*dt)}for(let i=0;i<bodies.length;i++){bodies[i].vx+=f.ba[i].x*dt;bodies[i].vy+=f.ba[i].y*dt}}
step(max){if(!this.p.length)return max;const dt=this.limit([],max,true,true),f=this.preparedForces;this.preparedForces=null;if(!(dt>1e-12))return 0;this.kick([],dt/2,null,f);this.drift(dt);this.kick([],dt/2,null,null,true);return dt}
clusters(analyze=true,keepMembers=false){const p=this.p,n=p.length;if(!n)return [];const root=this.cache?.p===p?this.cache.root:tree(p),densities=analyze?(this.cache?.p===p?this.cache.rho:this.density(root)):null,pool=this.clusterPool,parent=pool.parent?.length>=n?pool.parent:pool.parent=new Int32Array(n),rank=pool.rank?.length>=n?pool.rank:pool.rank=new Uint8Array(n),find=i=>{while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i]}return i};const link=(i,j,dx,dy,r,h)=>{if(r>1.55*h)return;let a=find(i),b=find(j);if(a===b)return;if(rank[a]<rank[b])[a,b]=[b,a];parent[b]=a;if(rank[a]===rank[b])rank[a]++};for(let i=0;i<n;i++){parent[i]=i;rank[i]=0}const neighbours=this.cache?.p===p?this.cache.neighbours:null;if(neighbours){for(let k=0,j=0;k<neighbours.length;k+=4,j+=2)link(this.cache.indices[j],this.cache.indices[j+1],neighbours[k],neighbours[k+1],neighbours[k+2],neighbours[k+3])}else pairs(root,p,link);const groups=new Map();for(let i=0;i<n;i++){const a=p[i],k=find(i);let q=groups.get(k);if(!q){q={m:0,x:0,y:0,vx:0,vy:0,r:0,count:0,materials:new Array(materials.length).fill(0),members:[]};groups.set(k,q)}q.m+=a[0];q.x+=a[0]*a[1];q.y+=a[0]*a[2];q.vx+=a[0]*a[3];q.vy+=a[0]*a[4];q.materials[a[9]]+=a[0];q.count++;q.members.push(i)}const out=[];for(const q of groups.values()){q.x/=q.m;q.y/=q.m;q.vx/=q.m;q.vy/=q.m;for(const i of q.members){const a=p[i];q.r=Math.max(q.r,Math.hypot(a[1]-q.x,a[2]-q.y)+a[6])}if(analyze&&q.count>=4){const theta=n<=256?0:.45,cached=q.count===n&&this.cache?.p===p?this.cache.grav.get(theta):null;let potential;if(cached)potential=cached.stats.E;else{const local=q.members.map(i=>p[i]);potential=gravity(tree(local),local,null,null,local.length<=256?0:.45).E;}let kinetic=0,thermal=0;for(const i of q.members){const a=p[i];kinetic+=.5*a[0]*((a[3]-q.vx)**2+(a[4]-q.vy)**2);const ratio=Math.max(1,densities[i]/a[7]);thermal+=a[0]*(a[5]+a[8]*(Math.log(ratio)+1/ratio-1))}q.binding=potential+kinetic+thermal;q.bound=q.binding<0;q.virial=2*kinetic/Math.max(1e-100,-potential)}if(!keepMembers)delete q.members;out.push(q)}out.sort((a,b)=>b.m-a.m);const host=out.find(q=>q.bound);if(host)for(const q of out){if(q===host||!q.bound||q.count<8)continue;const x=q.x-host.x,y=q.y-host.y,vx=q.vx-host.vx,vy=q.vy-host.vy,r=Math.hypot(x,y),mu=G*(q.m+host.m);if(r<=q.r+host.r)continue;const E=.5*(vx*vx+vy*vy)-mu/r,L=x*vy-y*vx;if(E>=0)continue;const a=-mu/(2*E),e=Math.sqrt(Math.max(0,1+2*E*L*L/(mu*mu))),peri=a*(1-e);q.orbit={a,e,peri,period:2*PI*Math.sqrt(a**3/mu),candidate:peri>Math.max(q.r+host.r,2.44*host.r*Math.cbrt(host.m*q.r**3/(q.m*host.r**3)))}}return out}
refine(bodies=[],cloud=[],maxNew=256,orbitalPriority=null){
 const n=this.p.length,room=Math.min(MAX-n,Math.max(0,Math.trunc(maxNew)),Math.max(1,Math.floor(n/8)));if(!room||!n)return {added:0,error:0,reason:"cap"};
 const rho=this.density(),rank=this.p.map((p,i)=>({i,score:Math.max(0,rho[i]/p[7]-1)+2*p[5]/p[8]+(orbitalPriority?.[i]||0)})).filter(q=>q.score>.12).sort((a,b)=>b.score-a.score||a.i-b.i).slice(0,room);
 if(!rank.length)return {added:0,error:0,reason:"no-zone"};
 const orbitalAdded=rank.reduce((s,q)=>s+(orbitalPriority?.[q.i]>0?1:0),0),indices=new Set(rank.map(q=>q.i)),before=this.energy(bodies)+this.crossEnergy(cloud),scale=Math.abs(this.geometry(n<=256?0:.45).grav.get(n<=256?0:.45).stats.E)+Math.abs(before),candidate=new Fluid();
 for(let i=0;i<n;i++){const p=this.p[i];if(!indices.has(i)){candidate.p.push(p.slice());continue}const angle=i*2.399963229728653,d=p[6]*.25;for(const sign of [-1,1]){const q=p.slice();q[0]/=2;q[1]+=sign*d*Math.cos(angle);q[2]+=sign*d*Math.sin(angle);q[6]/=Math.sqrt(2);candidate.p.push(q)}}
 const after=candidate.energy(bodies)+candidate.crossEnergy(cloud),error=Math.abs(after-before)/Math.max(1e-100,scale);if(!Number.isFinite(error)||error>.02)return {added:0,error,reason:"energy"};
 this.p=candidate.p;this.cache=candidate.cache;this.treePool=candidate.treePool;this.geometryBuffer=candidate.geometryBuffer;this.geometryIds=candidate.geometryIds;this.kernelBuffer=candidate.kernelBuffer;for(const name of ['gravityMass','gravityX','gravityY','gravityH']){const a=candidate.scratchBuffers.get(name);if(a)this.scratchBuffers.set(name,a)};return {added:rank.length,orbitalAdded,error,reason:"ok"}
}
captureCandidates(bodies,dt){const hits=new Map();if(!bodies.length)return hits;for(let i=0;i<this.p.length;i++){const p=this.p[i];let chosen=null,best=Infinity;for(const b of bodies){const vx=p[3]-b.vx,vy=p[4]-b.vy,x=p[1]-b.x-vx*dt,y=p[2]-b.y-vy*dt,A=vx*vx+vy*vy,B=x*vx+y*vy,C=x*x+y*y-b.r*b.r;let t;if(C<=0)t=0;else{const D=B*B-A*C;if(!A||B>=0||D<0)continue;t=C/(-B+Math.sqrt(D));if(t<0||t>dt)continue}if(t<best){best=t;chosen=b}}if(chosen){if(!hits.has(chosen))hits.set(chosen,[]);hits.get(chosen).push(i)}}return hits}
removeIndices(hits){if(!hits.size)return;const removed=new Set([...hits.values()].flat());this.p=this.p.filter((_,i)=>!removed.has(i));this.cache=null}
crossKick(cloud,dt){for(const a of this.p)for(const b of cloud){const dx=b[2]-a[1],dy=b[3]-a[2],soft=Math.max(.4*a[6],b[1]),f=G*dt/Math.pow(dx*dx+dy*dy+soft*soft,1.5);a[3]+=f*b[0]*dx;a[4]+=f*b[0]*dy;b[4]-=f*a[0]*dx;b[5]-=f*a[0]*dy}}
crossEnergy(cloud){let E=0;for(const a of this.p)for(const b of cloud)E-=G*a[0]*b[0]/Math.hypot(b[2]-a[1],b[3]-a[2],Math.max(.4*a[6],b[1]));return E}
drift(dt){this.cache=null;for(const p of this.p){p[1]+=p[3]*dt;p[2]+=p[4]*dt}}
energy(bodies=[]){return this.energyComponents(bodies).total}
energyComponents(bodies=[]){if(!this.p.length)return {total:0,gravity:0,kinetic:0,thermal:0,compression:0};const theta=this.p.length<=256?0:.45,c=this.geometry(theta),rho=c.rho;let E=c.grav.get(theta).stats.E,gravity=E,kinetic=0,thermal=0,compression=0;for(let i=0;i<this.p.length;i++){const a=this.p[i],q=Math.max(1,rho[i]/a[7]),cold=a[8]*(Math.log(q)+1/q-1),k=.5*(a[3]**2+a[4]**2);kinetic+=a[0]*k;thermal+=a[0]*a[5];compression+=a[0]*cold;E+=a[0]*(k+a[5]+cold);for(const b of bodies){const v=G*a[0]*b.m/Math.hypot(a[1]-b.x,a[2]-b.y,Math.max(b.r,a[6]*.4));E-=v;gravity-=v}}return {total:E,gravity,kinetic,thermal,compression}}
}
return {Fluid,validate,unpack,MAX,gravityModel:Q?'quadrupole-experimental':'monopole',W,grad,tree,pairs,gravity,thermalCoeff,thermalSound2,materials,chemistryRules,chemistryTemperature,chemistryInventory,react}
}
if(typeof module!=="undefined"){const P=require("./physics.js"),K=require("./sph-kernels.js");module.exports=createFluid(P,K);module.exports.createExperimentalFluid=()=>createFluid(P,K,131072);module.exports.createExperimentalQuadrupoleFluid=({capacity=65536,compiled=false,binaryPath}={})=>{const Q=require('./sph-quadrupole.cjs');return createFluid(P,K,capacity,{quadrupole:Q.quadrupole,createQuadrupole:compiled?()=>require('./sph-quadrupole-wasm.cjs').createQuadrupole(binaryPath):null})}}
if(typeof window!=="undefined"){const params=new URLSearchParams(typeof location!=="undefined"?location.search:""),quad=params.get("experimentalGravity")==="quadrupole";if(quad&&!window.AstraQuadrupole)throw Error("Module quadrupolaire absent");window.AstraFluid=createFluid(window.AstraPhysics,window.AstraSPHKernels,params.get("experimentalCapacity")==="1"?131072:65536,quad?window.AstraQuadrupole:null)}
