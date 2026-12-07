"use strict";
function createAccretion(P){
const {G,AU,MS,DAY}=P,MAX=1024,clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
function rng(seed){let s=seed>>>0;return ()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s/4294967296}}
function radius(m,rho){return Math.cbrt(3*m*MS/(4*Math.PI*rho))/AU}
function validate(d){if(!d)return {p:[],factor:1,merges:0,captures:0,heat:0};if(!Array.isArray(d.p)||d.p.length>MAX||!Number.isFinite(d.factor)||d.factor<1||d.factor>30||!["merges","captures","heat"].every(k=>Number.isFinite(d[k])&&d[k]>=0)||d.p.some(p=>!Array.isArray(p)||p.length!==8||!p.every(Number.isFinite)||p[0]<=0||p[1]<=0||p[6]<0||Math.abs(p[7])>1e30))throw Error("Population massive invalide");return {p:d.p.map(p=>p.slice()),factor:d.factor,merges:d.merges,captures:d.captures,heat:d.heat}}
class Cloud{
 constructor(){this.restore(null)}
 restore(d){const q=validate(d);this.p=q.p;this.factor=q.factor;this.merges=q.merges;this.captures=q.captures;this.heat=q.heat}
 snapshot(){return {p:this.p.map(p=>p.slice()),factor:this.factor,merges:this.merges,captures:this.captures,heat:this.heat}}
 clear(){this.restore(null)}
 mass(){return this.p.reduce((s,p)=>s+p[0],0)}
 momentum(){return this.p.reduce((s,p)=>({x:s.x+p[0]*p[4],y:s.y+p[0]*p[5],L:s.L+p[0]*(p[2]*p[5]-p[3]*p[4])+p[7]}),{x:0,y:0,L:0})}
 add({host=null,count=300,mass=3e-6,inner=.5,outer=1.5,density=3000,seed=1,rotation=1,dispersion=.03,mode="disk"}={}){
 if(![count,mass,inner,outer,density,seed,rotation,dispersion].every(Number.isFinite)||!Number.isInteger(count)||count<1||count+this.p.length>MAX||mass<=0||inner<0||outer<=inner||density<=0||Math.abs(rotation)>2||dispersion<0||dispersion>1||mode==="disk"&&!host)throw Error("Paramètres de population invalides");
 const random=rng(seed),m=mass/count,r=radius(m,density),p=[],center=host||{x:0,y:0,vx:0,vy:0,m:mass};if(mode==="disk"&&inner<=center.r+r)throw Error("Disque à l’intérieur de l’astre");
 for(let i=0;i<count;i++){const a=random()*2*Math.PI,d=Math.sqrt(inner*inner+(outer*outer-inner*inner)*random()),x=d*Math.cos(a),y=d*Math.sin(a),v=Math.sqrt(G*(mode==="disk"?center.m:mass)/Math.max(d,outer*.01)),vx=-rotation*v*Math.sin(a)+dispersion*v*(2*random()-1),vy=rotation*v*Math.cos(a)+dispersion*v*(2*random()-1);p.push([m,r,center.x+x,center.y+y,center.vx+vx,center.vy+vy,0,0])}
 const px=p.reduce((s,q)=>s+q[0]*(q[4]-center.vx),0)/mass,py=p.reduce((s,q)=>s+q[0]*(q[5]-center.vy),0)/mass;for(const q of p){q[4]-=px;q[5]-=py}this.p.push(...p);return p.length
 }
 limit(bodies,max){let h=max;const p=this.p;for(let i=0;i<p.length;i++){const a=p[i];for(let j=i+1;j<p.length;j++){const b=p[j],r=Math.hypot(b[2]-a[2],b[3]-a[3]),v=Math.hypot(b[4]-a[4],b[5]-a[5]),d=Math.max(r,(a[1]+b[1])*this.factor);h=Math.min(h,.06*Math.sqrt(d**3/(G*(a[0]+b[0]))));if(v)h=Math.min(h,.1*d/v)}for(const b of bodies){const d=Math.max(Math.hypot(b.x-a[2],b.y-a[3]),b.r+a[1]),v=Math.hypot(b.vx-a[4],b.vy-a[5]);h=Math.min(h,.04*Math.sqrt(d**3/(G*(a[0]+b.m))));if(v)h=Math.min(h,.08*d/v)}}return h}
 kick(bodies,h){const p=this.p;for(let i=0;i<p.length;i++){const a=p[i];for(let j=i+1;j<p.length;j++){const b=p[j],x=b[2]-a[2],y=b[3]-a[3],d2=x*x+y*y,soft=.2*(a[1]+b[1]),f=G*h/Math.pow(d2+soft*soft,1.5);a[4]+=f*b[0]*x;a[5]+=f*b[0]*y;b[4]-=f*a[0]*x;b[5]-=f*a[0]*y}for(const b of bodies){const x=b.x-a[2],y=b.y-a[3],d=Math.max(Math.hypot(x,y),b.r+a[1]),f=G*h/(d*d*d);a[4]+=f*b.m*x;a[5]+=f*b.m*y;b.vx-=f*a[0]*x;b.vy-=f*a[0]*y}}}
 energy(bodies){let E=0;for(let i=0;i<this.p.length;i++){const a=this.p[i];E+=.5*a[0]*(a[4]**2+a[5]**2);for(let j=i+1;j<this.p.length;j++){const b=this.p[j];E-=G*a[0]*b[0]/Math.hypot(a[2]-b[2],a[3]-b[3],.2*(a[1]+b[1]))}for(const b of bodies){const r=Math.hypot(b.x-a[2],b.y-a[3]),R=b.r+a[1];E-=G*a[0]*b.m*(r>=R?1/r:(3*R*R-r*r)/(2*R**3))}}return E}
 drift(h){for(const p of this.p){p[2]+=p[4]*h;p[3]+=p[5]*h}}
 merge(a,b){const m=a[0]+b[0],mu=a[0]*b[0]/m,dx=a[2]-b[2],dy=a[3]-b[3],vx=a[4]-b[4],vy=a[5]-b[5],loss=.5*mu*(vx*vx+vy*vy);this.heat+=loss;this.merges++;return [m,Math.cbrt(a[1]**3+b[1]**3),(a[2]*a[0]+b[2]*b[0])/m,(a[3]*a[0]+b[3]*b[0])/m,(a[4]*a[0]+b[4]*b[0])/m,(a[5]*a[0]+b[5]*b[0])/m,(a[6]*a[0]+b[6]*b[0]+loss)/m,a[7]+b[7]+mu*(dx*vy-dy*vx)]}
 resolve(bodies,h,capture){const p=this.p,hit=(x,y,vx,vy,R)=>{const den=vx*vx+vy*vy,t=den?clamp((x*vx+y*vy)/den,0,h):0;return (x-vx*t)**2+(y-vy*t)**2<=R*R};for(let i=0;i<p.length;i++){let a=p[i];for(let j=i+1;j<p.length;j++){let b=p[j];if(hit(a[2]-b[2],a[3]-b[3],a[4]-b[4],a[5]-b[5],(a[1]+b[1])*this.factor)){a=p[i]=this.merge(a,b);p.splice(j--,1)}}for(const b of bodies){if(hit(a[2]-b.x,a[3]-b.y,a[4]-b.vx,a[5]-b.vy,a[1]+b.r)){const mu=b.m*a[0]/(b.m+a[0]);this.heat+=.5*mu*((b.vx-a[4])**2+(b.vy-a[5])**2);capture(b,a);this.captures++;p.splice(i--,1);break}}}}
}
return {Cloud,validate,radius,MAX}
}
if(typeof module!=="undefined")module.exports=createAccretion(require("./physics.js"));
if(typeof window!=="undefined")window.AstraAccretion=createAccretion(window.AstraPhysics);
