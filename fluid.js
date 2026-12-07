"use strict";
function createFluid(P){
const {G,AU,DAY}=P,MAX=2048,PI=Math.PI;
function validate(d){if(!d)return {p:[]};if(!Array.isArray(d.p)||d.p.length>MAX||d.p.some(p=>!Array.isArray(p)||p.length!==10||!p.every(Number.isFinite)||p[0]<=0||p[5]<0||p[6]<=0||p[7]<=0||p[8]<=0||![0,1,2].includes(p[9])))throw Error("État SPH invalide");return {p:d.p.map(p=>p.slice())}}
function W(r,h){let q=r/h;return q>=2?0:10/(7*PI*h*h)*(q<1?1-1.5*q*q+.75*q*q*q:.25*(2-q)**3)}
function grad(r,h){let q=r/h;return q>=2||!r?0:10/(7*PI*h**3)*(q<1?-3*q+2.25*q*q:-.75*(2-q)**2)}
class Fluid{
constructor(){this.p=[]}
clear(){this.p=[]}
restore(d){this.p=validate(d).p}
snapshot(){return {p:this.p.map(p=>p.slice())}}
mass(){return this.p.reduce((s,p)=>s+p[0],0)}
momentum(){return this.p.reduce((s,p)=>({x:s.x+p[0]*p[3],y:s.y+p[0]*p[4],L:s.L+p[0]*(p[1]*p[4]-p[2]*p[3])}),{x:0,y:0,L:0})}
density(){const p=this.p,n=p.length,rho=new Float64Array(n);for(let i=0;i<n;i++)rho[i]=p[i][0]*W(0,p[i][6]);for(let i=0;i<n;i++)for(let j=i+1;j<n;j++){const a=p[i],b=p[j],r=Math.hypot(a[1]-b[1],a[2]-b[2]),h=(a[6]+b[6])/2,w=W(r,h);rho[i]+=b[0]*w;rho[j]+=a[0]*w}return rho}
add(b,count=512,core=.32){if(!Number.isInteger(count)||count<32||this.p.length+count>MAX||!Number.isFinite(core)||core<0||core>.9||![b.m,b.r,b.x,b.y,b.vx,b.vy].every(Number.isFinite)||b.m<=0||b.r<=0)throw Error("Paramètres SPH invalides");const start=this.p.length,R=b.r,h=1.8*R/Math.sqrt(count),cs2=8*G*b.m/R,spin=b.matter?.spin||0,coreArea=core/(core+2.2*(1-core)),nCore=core?Math.max(1,Math.min(count-1,Math.round(coreArea*count))):0;const local=[];for(let i=0;i<count;i++){const f=(i+.5)/count,a=i*2.399963229728653;const kind=i<nCore?0:1,area=kind===0?coreArea*(i+.5)/nCore:coreArea+(1-coreArea)*(i-nCore+.5)/(count-nCore),r=R*Math.sqrt(area),x=r*Math.cos(a),y=r*Math.sin(a),m=b.m*(kind===0?core/nCore:(1-core)/(count-nCore));local.push([m,b.x+x,b.y+y,b.vx-spin*y,b.vy+spin*x,0,h,1,cs2*(kind===0?1.5:1),kind])}let x=0,y=0,vx=0,vy=0;for(const p of local){x+=p[0]*(p[1]-b.x);y+=p[0]*(p[2]-b.y);vx+=p[0]*(p[3]-b.vx);vy+=p[0]*(p[4]-b.vy)}for(const p of local){p[1]-=x/b.m;p[2]-=y/b.m;p[3]-=vx/b.m;p[4]-=vy/b.m}this.p.push(...local);
const rho=this.density();for(let i=start;i<this.p.length;i++){const p=this.p[i],f=Math.min(1,((p[1]-b.x)**2+(p[2]-b.y)**2)/R**2),over=.55*G*b.m/R*(1-f)/p[8];p[7]=Math.max(1e-30,rho[i]/(1+over));}return count}
forces(bodies=[]){const p=this.p,n=p.length,rho=this.density(),ax=new Float64Array(n),ay=new Float64Array(n),du=new Float64Array(n),pressure=p.map((q,i)=>q[8]*Math.max(0,rho[i]-q[7])+.4*rho[i]*q[5]),ba=bodies.map(()=>({x:0,y:0}));for(let i=0;i<n;i++){const a=p[i];for(let j=i+1;j<n;j++){const b=p[j],dx=a[1]-b[1],dy=a[2]-b[2],r2=dx*dx+dy*dy,r=Math.sqrt(r2),h=(a[6]+b[6])/2,soft=.4*h;let k=-G/Math.pow(r2+soft*soft,1.5);if(r>0&&r<2*h){const vx=a[3]-b[3],vy=a[4]-b[4],dot=vx*dx+vy*dy,mu=h*dot/(r2+.01*h*h),c=Math.sqrt(Math.max(a[8],b[8])+.56*Math.max(a[5],b[5])),vis=dot<0?(-c*mu+2*mu*mu)/((rho[i]+rho[j])/2):0,f=-(pressure[i]/rho[i]**2+pressure[j]/rho[j]**2+vis)*grad(r,h)/r;k+=f;const thermal=-(.4*a[5]/rho[i]+.4*b[5]/rho[j]+vis)*grad(r,h)/r,work=-.5*thermal*dot;du[i]+=b[0]*work;du[j]+=a[0]*work}ax[i]+=b[0]*k*dx;ay[i]+=b[0]*k*dy;ax[j]-=a[0]*k*dx;ay[j]-=a[0]*k*dy}
for(let j=0;j<bodies.length;j++){const b=bodies[j],dx=b.x-a[1],dy=b.y-a[2],r=Math.hypot(dx,dy),soft=Math.max(b.r,a[6]*.4),f=G/Math.pow(r*r+soft*soft,1.5);ax[i]+=b.m*f*dx;ay[i]+=b.m*f*dy;ba[j].x-=a[0]*f*dx;ba[j].y-=a[0]*f*dy}}
return {ax,ay,du,rho,ba}}
limit(bodies,max){let h=max;if(!this.p.length)return h;let vx=0,vy=0,m=0;for(const p of this.p){m+=p[0];vx+=p[0]*p[3];vy+=p[0]*p[4]}vx/=m;vy/=m;for(const p of this.p){let c=Math.sqrt(p[8]+.56*p[5]);h=Math.min(h,.12*p[6]/Math.max(c+Math.hypot(p[3]-vx,p[4]-vy),1e-30));for(const b of bodies){const r=Math.max(b.r,p[6],Math.hypot(b.x-p[1],b.y-p[2]));h=Math.min(h,.06*Math.sqrt(r**3/(G*b.m)))}}return h}
kick(bodies,dt){if(!this.p.length)return;const f=this.forces(bodies);for(let i=0;i<this.p.length;i++){const p=this.p[i];p[3]+=f.ax[i]*dt;p[4]+=f.ay[i]*dt;p[5]=Math.max(0,p[5]+f.du[i]*dt)}for(let i=0;i<bodies.length;i++){bodies[i].vx+=f.ba[i].x*dt;bodies[i].vy+=f.ba[i].y*dt}}
crossKick(cloud,dt){for(const a of this.p)for(const b of cloud){const dx=b[2]-a[1],dy=b[3]-a[2],soft=Math.max(.4*a[6],b[1]),f=G*dt/Math.pow(dx*dx+dy*dy+soft*soft,1.5);a[3]+=f*b[0]*dx;a[4]+=f*b[0]*dy;b[4]-=f*a[0]*dx;b[5]-=f*a[0]*dy}}
crossEnergy(cloud){let E=0;for(const a of this.p)for(const b of cloud)E-=G*a[0]*b[0]/Math.hypot(b[2]-a[1],b[3]-a[2],Math.max(.4*a[6],b[1]));return E}
drift(dt){for(const p of this.p){p[1]+=p[3]*dt;p[2]+=p[4]*dt}}
energy(bodies=[]){if(!this.p.length)return 0;let E=0;const rho=this.density();for(let i=0;i<this.p.length;i++){const a=this.p[i];const q=Math.max(1,rho[i]/a[7]),cold=a[8]*(Math.log(q)+1/q-1);E+=a[0]*(.5*(a[3]**2+a[4]**2)+a[5]+cold);for(let j=i+1;j<this.p.length;j++){const b=this.p[j];E-=G*a[0]*b[0]/Math.hypot(a[1]-b[1],a[2]-b[2],.2*(a[6]+b[6]))}for(const b of bodies)E-=G*a[0]*b.m/Math.hypot(a[1]-b.x,a[2]-b.y,Math.max(b.r,a[6]*.4))}return E}
}
return {Fluid,validate,MAX,W,grad}
}
if(typeof module!=="undefined")module.exports=createFluid(require("./physics.js"));
if(typeof window!=="undefined")window.AstraFluid=createFluid(window.AstraPhysics);
