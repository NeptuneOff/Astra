"use strict";
function createFluid(P){
const {G,AU,DAY}=P,MAX=8192,PI=Math.PI;
function validate(d){if(!d)return {p:[]};if(!Array.isArray(d.p)||d.p.length>MAX||d.p.some(p=>!Array.isArray(p)||p.length!==10||!p.every(Number.isFinite)||p[0]<=0||p[5]<0||p[6]<=0||p[7]<=0||p[8]<=0||![0,1,2].includes(p[9])))throw Error("État SPH invalide");return {p:d.p.map(p=>p.slice())}}
function W(r,h){let q=r/h;return q>=2?0:10/(7*PI*h*h)*(q<1?1-1.5*q*q+.75*q*q*q:.25*(2-q)**3)}
function grad(r,h){let q=r/h;return q>=2||!r?0:10/(7*PI*h**3)*(q<1?-3*q+2.25*q*q:-.75*(2-q)**2)}

// Symmetric dual-tree traversal: accepted node pairs exchange equal/opposite
// forces at their mass centres. Near field and hydrodynamic neighbours stay exact.
function tree(p){
 if(!p.length)return null;
 function build(ids,depth=0){let m=0,x=0,y=0,hs=0,hm=0,l=Infinity,r=-Infinity,b=Infinity,t=-Infinity;for(const i of ids){const q=p[i];m+=q[0];x+=q[0]*q[1];y+=q[0]*q[2];hs+=q[0]*q[6];hm=Math.max(hm,q[6]);l=Math.min(l,q[1]);r=Math.max(r,q[1]);b=Math.min(b,q[2]);t=Math.max(t,q[2])}const a={m,x:x/m,y:y/m,h:hs/m,hm,l,r,b,t,size:Math.max(r-l,t-b),ax:0,ay:0,ids:null,kids:null};if(ids.length<=8||depth>=40||a.size===0){a.ids=ids;return a}const mx=(l+r)/2,my=(b+t)/2,groups=[[],[],[],[]];for(const i of ids){const q=p[i];groups[(q[1]>mx?1:0)+(q[2]>my?2:0)].push(i)}a.kids=groups.filter(g=>g.length).map(g=>build(g,depth+1));return a}
 return build(Array.from({length:p.length},(_,i)=>i))
}
function pairs(root,p,fn,padding=1){if(!root)return 0;let count=0;function search(a,b){if(a===b){if(a.ids){for(let i=0;i<a.ids.length;i++)for(let j=i+1;j<a.ids.length;j++)visit(a.ids[i],a.ids[j]);}else for(let i=0;i<a.kids.length;i++)for(let j=i;j<a.kids.length;j++)search(a.kids[i],a.kids[j]);return}
 const dx=Math.max(0,a.l-b.r,b.l-a.r),dy=Math.max(0,a.b-b.t,b.b-a.t);if(dx*dx+dy*dy>=padding*padding*(a.hm+b.hm)**2)return;
 if(a.ids&&b.ids){for(const i of a.ids)for(const j of b.ids)visit(i,j)}else if(!a.ids&&(b.ids||a.size>=b.size))for(const k of a.kids)search(k,b);else for(const k of b.kids)search(a,k)}
 function visit(i,j){const a=p[i],b=p[j],dx=a[1]-b[1],dy=a[2]-b[2],r2=dx*dx+dy*dy,h=(a[6]+b[6])/2;if(r2<4*h*h*padding*padding){fn(i,j,dx,dy,Math.sqrt(r2),h);count++}}search(root,root);return count}
function gravity(root,p,ax,ay,theta=.45){let E=0,exact=0,approx=0;if(!root)return {E,exact,approx};const n=p.length,m=new Float64Array(n),x=new Float64Array(n),y=new Float64Array(n),hs=new Float64Array(n);for(let i=0;i<n;i++){const q=p[i];m[i]=q[0];x[i]=q[1];y[i]=q[2];hs[i]=q[6]}function pair(i,j){const dx=x[j]-x[i],dy=y[j]-y[i],soft=.2*(hs[i]+hs[j]),d2=dx*dx+dy*dy+soft*soft,r=Math.sqrt(d2),mi=m[i],mj=m[j];E-=G*mi*mj/r;exact++;if(ax){const f=G/(d2*r);ax[i]+=f*mj*dx;ay[i]+=f*mj*dy;ax[j]-=f*mi*dx;ay[j]-=f*mi*dy}}
 function visit(a,b){if(a===b){if(a.ids){for(let i=0;i<a.ids.length;i++)for(let j=i+1;j<a.ids.length;j++)pair(a.ids[i],a.ids[j])}else for(let i=0;i<a.kids.length;i++)for(let j=i;j<a.kids.length;j++)visit(a.kids[i],a.kids[j]);return}
 const dx=b.x-a.x,dy=b.y-a.y,d2=dx*dx+dy*dy,size=a.size+b.size;
 if(theta>0&&d2>0&&size*size<theta*theta*d2&&d2>4*(a.hm+b.hm)**2){const soft=.2*(a.h+b.h),s2=d2+soft*soft,r=Math.sqrt(s2);E-=G*a.m*b.m/r;approx++;if(ax){const f=G/(s2*r);a.ax+=f*b.m*dx;a.ay+=f*b.m*dy;b.ax-=f*a.m*dx;b.ay-=f*a.m*dy}return}
 if(a.ids&&b.ids){for(const i of a.ids)for(const j of b.ids)pair(i,j)}else if(!a.ids&&(b.ids||a.size>=b.size))for(const k of a.kids)visit(k,b);else for(const k of b.kids)visit(a,k)}
 if(ax){function reset(a){a.ax=0;a.ay=0;if(a.kids)for(const k of a.kids)reset(k)}reset(root)}visit(root,root);if(ax){function spread(a,x,y){x+=a.ax;y+=a.ay;if(a.ids)for(const i of a.ids){ax[i]+=x;ay[i]+=y}else for(const k of a.kids)spread(k,x,y)}spread(root,0,0)}return {E,exact,approx}}

function unpack(data){if(!(data instanceof Float64Array)||data.length%10||data.length/10>MAX)throw Error("Buffer SPH invalide");const p=[];for(let i=0;i<data.length;i+=10)p.push(Array.from(data.subarray(i,i+10)));return {p}}
class Fluid{
constructor(){this.p=[];this.cache=null;this.verlet=null;this.neighbourBuilds=0;this.neighbourReuses=0}
clear(){this.p=[];this.cache=null;this.verlet=null}
restore(d){this.p=validate(d).p;this.cache=null;this.verlet=null}
snapshot(){return {p:this.p.map(p=>p.slice())}}
pack(){const data=new Float64Array(this.p.length*10);for(let i=0;i<this.p.length;i++)data.set(this.p[i],i*10);return data}

mass(){return this.p.reduce((s,p)=>s+p[0],0)}
momentum(){return this.p.reduce((s,p)=>({x:s.x+p[0]*p[3],y:s.y+p[0]*p[4],L:s.L+p[0]*(p[1]*p[4]-p[2]*p[3])}),{x:0,y:0,L:0})}
density(root=tree(this.p)){const p=this.p,rho=new Float64Array(p.length);for(let i=0;i<p.length;i++)rho[i]=p[i][0]*W(0,p[i][6]);pairs(root,p,(i,j,dx,dy,r,h)=>{const w=W(r,h);rho[i]+=p[j][0]*w;rho[j]+=p[i][0]*w});return rho}
add(b,count=512,core=.32,composition=null,balance=false){
 if(!Number.isInteger(count)||count<32||this.p.length+count>MAX||!Number.isFinite(core)||core<0||core>1||![b.m,b.r,b.x,b.y,b.vx,b.vy].every(Number.isFinite)||b.m<=0||b.r<=0)throw Error("Paramètres SPH invalides");
 const fractions=composition?[composition.iron||0,composition.rock||0,composition.water||0]:[core,1-core,0],sum=fractions.reduce((s,v)=>s+v,0);if(!(sum>0)||fractions.some(v=>!Number.isFinite(v)||v<0)||composition?.gas>1e-8)throw Error("Composition SPH solide invalide");
 const layers=fractions.map((f,k)=>({k,f:f/sum,area:f/[7874,3300,1000][k],n:0})).filter(q=>q.f>0),areaTotal=layers.reduce((s,q)=>s+q.area,0);
 let left=count;for(let i=0;i<layers.length;i++){const q=layers[i];q.area/=areaTotal;q.n=i===layers.length-1?left:Math.max(1,Math.min(left-(layers.length-i-1),Math.round(q.area*count)));left-=q.n}
 const start=this.p.length,R=b.r,h=1.8*R/Math.sqrt(count),cs2=8*G*b.m/R,spin=b.matter?.spin||0,local=[];let area0=0,index=0;for(const layer of layers){for(let i=0;i<layer.n;i++){const a=index++*2.399963229728653,rad=R*Math.sqrt(area0+layer.area*(i+.5)/layer.n),x=rad*Math.cos(a),y=rad*Math.sin(a),m=b.m*layer.f/layer.n;local.push([m,b.x+x,b.y+y,b.vx-spin*y,b.vy+spin*x,0,h,1,cs2*[1.5,1,.65][layer.k],layer.k])}area0+=layer.area}
 let x=0,y=0;for(const p of local){x+=p[0]*(p[1]-b.x);y+=p[0]*(p[2]-b.y)}let I=0;for(const p of local){p[1]-=x/b.m;p[2]-=y/b.m;I+=p[0]*((p[1]-b.x)**2+(p[2]-b.y)**2)}const omega=I?spin*.4*b.m*R*R/I:0;for(const p of local){p[3]=b.vx-omega*(p[2]-b.y);p[4]=b.vy+omega*(p[1]-b.x)}
 const isolated=new Fluid();isolated.p=local;const rho=isolated.density();this.p.push(...local);this.cache=null;for(let i=start;i<this.p.length;i++){const p=this.p[i],f=Math.min(1,((p[1]-b.x)**2+(p[2]-b.y)**2)/R**2),over=.55*G*b.m/R*(1-f)/p[8];p[7]=Math.max(1e-30,rho[i-start]/(1+over))}if(balance)this.balance(start);return count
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
 for(let i=0;i<n;i++)p[i][7]=ref[i]*(1-blend)+target[i]*blend;this.cache=null;return {before,after:best,blend}
}
// Buffered neighbour candidates: rebuild before any particle can cross its skin.
// Actual support tests and kernel evaluation always use current positions.
visitNeighbours(root,fn){const p=this.p,n=p.length;let v=this.verlet,valid=!!v&&v.p===p&&v.ref.length===n*3;if(valid){for(let i=0;i<n;i++){const a=p[i],k=i*3,dx=a[1]-v.ref[k],dy=a[2]-v.ref[k+1];if(a[6]!==v.ref[k+2]||dx*dx+dy*dy>(.18*a[6])**2){valid=false;break}}}if(!valid){let ids=[];pairs(root,p,(i,j)=>{if(ids){if(ids.length>=1000000)ids=null;else ids.push(i,j)}},1.2);if(!ids){this.verlet=null;return pairs(root,p,fn)}const ref=new Float64Array(n*3);for(let i=0;i<n;i++){ref[i*3]=p[i][1];ref[i*3+1]=p[i][2];ref[i*3+2]=p[i][6]}v=this.verlet={p,ref,ids:Int32Array.from(ids)};this.neighbourBuilds++}else this.neighbourReuses++;let count=0;const ids=v.ids;for(let k=0;k<ids.length;k+=2){const i=ids[k],j=ids[k+1],a=p[i],b=p[j],dx=a[1]-b[1],dy=a[2]-b[2],r2=dx*dx+dy*dy,h=(a[6]+b[6])*.5;if(r2<4*h*h){fn(i,j,dx,dy,Math.sqrt(r2),h);count++}}return count}
geometry(theta){const p=this.p,n=p.length;if(!this.cache||this.cache.p!==p){const root=tree(p),rho=new Float64Array(n);for(let i=0;i<n;i++)rho[i]=p[i][0]*W(0,p[i][6]);let neighbours=[];const count=this.visitNeighbours(root,(i,j,dx,dy,r,h)=>{const w=W(r,h);rho[i]+=p[j][0]*w;rho[j]+=p[i][0]*w;if(neighbours){if(neighbours.length>=1800000)neighbours=null;else neighbours.push(i,j,dx,dy,r,h)}});this.cache={p,root,rho,neighbours:neighbours?Float64Array.from(neighbours):null,count,grav:new Map()}}const c=this.cache;if(!c.grav.has(theta)){const ax=new Float64Array(n),ay=new Float64Array(n),stats=gravity(c.root,p,ax,ay,theta);c.grav.clear();c.grav.set(theta,{ax,ay,stats})}return c}
forces(bodies=[],theta=this.p.length<=256?0:.45){const p=this.p,n=p.length,c=this.geometry(theta),{root,rho}=c,g0=c.grav.get(theta),ax=g0.ax.slice(),ay=g0.ay.slice(),du=new Float64Array(n),pressure=new Float64Array(n),thermalPressure=new Float64Array(n),ba=bodies.map(()=>({x:0,y:0})),stats={...g0.stats,neighbours:c.count,neighbourBuilds:this.neighbourBuilds,neighbourReuses:this.neighbourReuses};
for(let i=0;i<n;i++){const q=p[i],inv=1/rho[i];thermalPressure[i]=.4*q[5]*inv;pressure[i]=q[8]*Math.max(0,rho[i]-q[7])*inv*inv+thermalPressure[i]}
const hydroPair=(i,j,dx,dy,r,h)=>{if(!r)return;const a=p[i],b=p[j],vx=a[3]-b[3],vy=a[4]-b[4],dot=vx*dx+vy*dy,mu=h*dot/(r*r+.01*h*h),vis=dot<0?(-Math.sqrt(Math.max(a[8],b[8])+.56*Math.max(a[5],b[5]))*mu+2*mu*mu)/((rho[i]+rho[j])/2):0,g=grad(r,h)/r,f=-(pressure[i]+pressure[j]+vis)*g,thermal=-(thermalPressure[i]+thermalPressure[j]+vis)*g,work=-.5*thermal*dot;du[i]+=b[0]*work;du[j]+=a[0]*work;ax[i]+=b[0]*f*dx;ay[i]+=b[0]*f*dy;ax[j]-=a[0]*f*dx;ay[j]-=a[0]*f*dy};if(c.neighbours){const q=c.neighbours;for(let k=0;k<q.length;k+=6)hydroPair(q[k],q[k+1],q[k+2],q[k+3],q[k+4],q[k+5])}else pairs(root,p,hydroPair);
for(let i=0;i<n;i++){const a=p[i];for(let j=0;j<bodies.length;j++){const b=bodies[j],dx=b.x-a[1],dy=b.y-a[2],soft=Math.max(b.r,a[6]*.4),f=G/Math.pow(dx*dx+dy*dy+soft*soft,1.5);ax[i]+=b.m*f*dx;ay[i]+=b.m*f*dy;ba[j].x-=a[0]*f*dx;ba[j].y-=a[0]*f*dy}}this.stats=stats;return {ax,ay,du,rho,ba,stats}}
limit(bodies,max){let h=max;if(!this.p.length)return h;const p=this.p,c=this.geometry(p.length<=256?0:.45),signal=new Float64Array(p.length),sound=new Float64Array(p.length),g=c.grav.values().next().value;for(let i=0;i<p.length;i++)signal[i]=sound[i]=Math.sqrt(p[i][8]+.56*p[i][5]);const visit=(i,j,dx,dy,r,H)=>{if(!r)return;const a=p[i],b=p[j],v=Math.max(0,-((a[3]-b[3])*dx+(a[4]-b[4])*dy)/r),s=.5*(sound[i]+sound[j])+1.5*v;signal[i]=Math.max(signal[i],s);signal[j]=Math.max(signal[j],s)};if(c.neighbours){const q=c.neighbours;for(let k=0;k<q.length;k+=6)visit(q[k],q[k+1],q[k+2],q[k+3],q[k+4],q[k+5])}else pairs(c.root,p,visit);
 for(let i=0;i<p.length;i++){const q=p[i];h=Math.min(h,.12*q[6]/Math.max(signal[i],1e-30),.12*Math.sqrt(q[6]/Math.max(1e-30,Math.hypot(g.ax[i],g.ay[i]))));for(const b of bodies){const r=Math.max(b.r,q[6],Math.hypot(b.x-q[1],b.y-q[2])),v=Math.hypot(b.vx-q[3],b.vy-q[4]);h=Math.min(h,.06*Math.sqrt(r**3/(G*b.m)),v?.08*r/v:Infinity)}}return h}

kick(bodies,dt){if(!this.p.length)return;const f=this.forces(bodies);for(let i=0;i<this.p.length;i++){const p=this.p[i];p[3]+=f.ax[i]*dt;p[4]+=f.ay[i]*dt;p[5]=Math.max(0,p[5]+f.du[i]*dt)}for(let i=0;i<bodies.length;i++){bodies[i].vx+=f.ba[i].x*dt;bodies[i].vy+=f.ba[i].y*dt}}
clusters(analyze=true){const p=this.p,n=p.length;if(!n)return [];const root=this.cache?.p===p?this.cache.root:tree(p),densities=analyze?(this.cache?.p===p?this.cache.rho:this.density(root)):null,parent=Int32Array.from({length:n},(_,i)=>i),rank=new Uint8Array(n),find=i=>{while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i]}return i};const link=(i,j,dx,dy,r,h)=>{if(r>1.55*h)return;let a=find(i),b=find(j);if(a===b)return;if(rank[a]<rank[b])[a,b]=[b,a];parent[b]=a;if(rank[a]===rank[b])rank[a]++};const neighbours=this.cache?.p===p?this.cache.neighbours:null;if(neighbours){for(let k=0;k<neighbours.length;k+=6)link(neighbours[k],neighbours[k+1],neighbours[k+2],neighbours[k+3],neighbours[k+4],neighbours[k+5])}else pairs(root,p,link);const groups=new Map();for(let i=0;i<n;i++){const a=p[i],k=find(i);let q=groups.get(k);if(!q){q={m:0,x:0,y:0,vx:0,vy:0,r:0,count:0,materials:[0,0,0],members:[]};groups.set(k,q)}q.m+=a[0];q.x+=a[0]*a[1];q.y+=a[0]*a[2];q.vx+=a[0]*a[3];q.vy+=a[0]*a[4];q.materials[a[9]]+=a[0];q.count++;q.members.push(i)}const out=[];for(const q of groups.values()){q.x/=q.m;q.y/=q.m;q.vx/=q.m;q.vy/=q.m;for(const i of q.members){const a=p[i];q.r=Math.max(q.r,Math.hypot(a[1]-q.x,a[2]-q.y)+a[6])}if(analyze&&q.count>=4){const local=q.members.map(i=>p[i]),root=tree(local),potential=q.count===n&&this.cache?.p===p&&this.cache.grav.has(n<=256?0:.45)?this.cache.grav.get(n<=256?0:.45).stats.E:gravity(root,local,null,null,local.length<=256?0:.45).E;let kinetic=0,thermal=0;for(const i of q.members){const a=p[i];kinetic+=.5*a[0]*((a[3]-q.vx)**2+(a[4]-q.vy)**2);const ratio=Math.max(1,densities[i]/a[7]);thermal+=a[0]*(a[5]+a[8]*(Math.log(ratio)+1/ratio-1))}q.binding=potential+kinetic+thermal;q.bound=q.binding<0;q.virial=2*kinetic/Math.max(1e-100,-potential)}delete q.members;out.push(q)}out.sort((a,b)=>b.m-a.m);const host=out.find(q=>q.bound);if(host)for(const q of out){if(q===host||!q.bound||q.count<8)continue;const x=q.x-host.x,y=q.y-host.y,vx=q.vx-host.vx,vy=q.vy-host.vy,r=Math.hypot(x,y),mu=G*(q.m+host.m);if(r<=q.r+host.r)continue;const E=.5*(vx*vx+vy*vy)-mu/r,L=x*vy-y*vx;if(E>=0)continue;const a=-mu/(2*E),e=Math.sqrt(Math.max(0,1+2*E*L*L/(mu*mu))),peri=a*(1-e);q.orbit={a,e,peri,period:2*PI*Math.sqrt(a**3/mu),candidate:peri>Math.max(q.r+host.r,2.44*host.r*Math.cbrt(host.m*q.r**3/(q.m*host.r**3)))}}return out}
refine(bodies=[],cloud=[],maxNew=256){
 const n=this.p.length,room=Math.min(MAX-n,Math.max(0,Math.trunc(maxNew)),Math.max(1,Math.floor(n/8)));if(!room||!n)return {added:0,error:0,reason:"cap"};
 const rho=this.density(),rank=this.p.map((p,i)=>({i,score:Math.max(0,rho[i]/p[7]-1)+2*p[5]/p[8]})).filter(q=>q.score>.12).sort((a,b)=>b.score-a.score||a.i-b.i).slice(0,room);
 if(!rank.length)return {added:0,error:0,reason:"no-shock"};
 const indices=new Set(rank.map(q=>q.i)),before=this.energy(bodies)+this.crossEnergy(cloud),scale=Math.abs(this.geometry(n<=256?0:.45).grav.get(n<=256?0:.45).stats.E)+Math.abs(before),candidate=new Fluid();
 for(let i=0;i<n;i++){const p=this.p[i];if(!indices.has(i)){candidate.p.push(p.slice());continue}const angle=i*2.399963229728653,d=p[6]*.25;for(const sign of [-1,1]){const q=p.slice();q[0]/=2;q[1]+=sign*d*Math.cos(angle);q[2]+=sign*d*Math.sin(angle);q[6]/=Math.sqrt(2);candidate.p.push(q)}}
 const after=candidate.energy(bodies)+candidate.crossEnergy(cloud),error=Math.abs(after-before)/Math.max(1e-100,scale);if(!Number.isFinite(error)||error>.02)return {added:0,error,reason:"energy"};
 this.p=candidate.p;this.cache=candidate.cache;return {added:rank.length,error,reason:"ok"}
}
captureCandidates(bodies,dt){const hits=new Map();if(!bodies.length)return hits;for(let i=0;i<this.p.length;i++){const p=this.p[i];let chosen=null,best=Infinity;for(const b of bodies){const vx=p[3]-b.vx,vy=p[4]-b.vy,x=p[1]-b.x-vx*dt,y=p[2]-b.y-vy*dt,A=vx*vx+vy*vy,B=x*vx+y*vy,C=x*x+y*y-b.r*b.r;let t;if(C<=0)t=0;else{const D=B*B-A*C;if(!A||B>=0||D<0)continue;t=C/(-B+Math.sqrt(D));if(t<0||t>dt)continue}if(t<best){best=t;chosen=b}}if(chosen){if(!hits.has(chosen))hits.set(chosen,[]);hits.get(chosen).push(i)}}return hits}
removeIndices(hits){if(!hits.size)return;const removed=new Set([...hits.values()].flat());this.p=this.p.filter((_,i)=>!removed.has(i));this.cache=null}
crossKick(cloud,dt){for(const a of this.p)for(const b of cloud){const dx=b[2]-a[1],dy=b[3]-a[2],soft=Math.max(.4*a[6],b[1]),f=G*dt/Math.pow(dx*dx+dy*dy+soft*soft,1.5);a[3]+=f*b[0]*dx;a[4]+=f*b[0]*dy;b[4]-=f*a[0]*dx;b[5]-=f*a[0]*dy}}
crossEnergy(cloud){let E=0;for(const a of this.p)for(const b of cloud)E-=G*a[0]*b[0]/Math.hypot(b[2]-a[1],b[3]-a[2],Math.max(.4*a[6],b[1]));return E}
drift(dt){this.cache=null;for(const p of this.p){p[1]+=p[3]*dt;p[2]+=p[4]*dt}}
energy(bodies=[]){if(!this.p.length)return 0;const theta=this.p.length<=256?0:.45,c=this.geometry(theta),rho=c.rho;let E=c.grav.get(theta).stats.E;for(let i=0;i<this.p.length;i++){const a=this.p[i];const q=Math.max(1,rho[i]/a[7]),cold=a[8]*(Math.log(q)+1/q-1);E+=a[0]*(.5*(a[3]**2+a[4]**2)+a[5]+cold);for(const b of bodies)E-=G*a[0]*b.m/Math.hypot(a[1]-b.x,a[2]-b.y,Math.max(b.r,a[6]*.4))}return E}
}
return {Fluid,validate,unpack,MAX,W,grad,tree,pairs,gravity}
}
if(typeof module!=="undefined")module.exports=createFluid(require("./physics.js"));
if(typeof window!=="undefined")window.AstraFluid=createFluid(window.AstraPhysics);
