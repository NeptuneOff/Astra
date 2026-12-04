"use strict";
function createGalaxy(){
const G=1,PI=Math.PI;
function rng(seed){let s=seed>>>0;return ()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s/4294967296}}
function tree(p){if(!p.length)return null;let xmin=Infinity,xmax=-Infinity,ymin=Infinity,ymax=-Infinity;for(const b of p){xmin=Math.min(xmin,b.x);xmax=Math.max(xmax,b.x);ymin=Math.min(ymin,b.y);ymax=Math.max(ymax,b.y)}const size=Math.max(xmax-xmin,ymax-ymin,1e-8)*1.001;
function node(indices,x,y,s,depth){let m=0,cx=0,cy=0;for(const i of indices){const b=p[i];m+=b.m;cx+=b.x*b.m;cy+=b.y*b.m}if(!m)return null;const n={x,y,s,m,cx:cx/m,cy:cy/m,leaf:null,children:null};if(indices.length<=8||depth>=30||s<1e-10){n.leaf=indices;return n}let a=[[],[],[],[]];for(const i of indices){const q=p[i];a[(q.x>=x?1:0)+(q.y>=y?2:0)].push(i)}n.children=a.map((v,k)=>v.length?node(v,x+(k&1?1:-1)*s/4,y+(k&2?1:-1)*s/4,s/2,depth+1):null).filter(Boolean);return n}
return node(p.map((_,i)=>i),(xmin+xmax)/2,(ymin+ymax)/2,size,0)}
function acceleration(p,root,i,theta=.6,soft=.015){const b=p[i],eps=soft*soft;let ax=0,ay=0;const stack=root?[root]:[];function add(m,x,y){let dx=x-b.x,dy=y-b.y,r2=dx*dx+dy*dy+eps,f=G*m/(r2*Math.sqrt(r2));ax+=f*dx;ay+=f*dy}while(stack.length){let n=stack.pop();if(n.leaf){for(const j of n.leaf)if(j!==i)add(p[j].m,p[j].x,p[j].y);continue}let d=Math.hypot(n.cx-b.x,n.cy-b.y),contains=Math.abs(b.x-n.x)<=n.s/2&&Math.abs(b.y-n.y)<=n.s/2;if(!contains&&d>0&&n.s/d<theta)add(n.m,n.cx,n.cy);else stack.push(...n.children)}return {x:ax,y:ay}}
function exact(p,i,soft=.015){let b=p[i],x=0,y=0;for(let j=0;j<p.length;j++){if(i===j)continue;let a=p[j],dx=a.x-b.x,dy=a.y-b.y,r2=dx*dx+dy*dy+soft*soft,f=a.m/(r2*Math.sqrt(r2));x+=f*dx;y+=f*dy}return {x,y}}
function nfwMass(r,m,rs=.35,cut=3){if(r<=0||m<=0)return 0;let x=Math.min(r,cut)/rs,c=cut/rs;return m*(Math.log1p(x)-x/(1+x))/(Math.log1p(c)-c/(1+c))}
class Galaxy{
 constructor(opts={}){this.reset(opts)}
 reset({count=1600,seed=42,theta=.6,halo=2,encounter=.35,binary=true}={}){count=Math.max(100,Math.min(5000,Math.trunc(count)));this.theta=Math.max(.2,Math.min(1,theta));this.halo=Math.max(0,Math.min(8,halo));this.soft=.025;this.t=0;this.p=[];this.a=null;const random=rng(seed),sides=binary?[-1,1]:[0];for(const side of sides){let n=binary?Math.floor(count/2)+(side===1?count%2:0):count,mass=1/sides.length;for(let i=0;i<n;i++){let r=.06+1.3*Math.sqrt((i+.5)/n),a=2*PI*random(),density=mass*(r/1.36)**2,vc=Math.sqrt((density+nfwMass(r,this.halo*mass))/r),x0=side*1.65,y0=side*.45,vx0=-side*encounter,vy0=-side*.13;this.p.push({x:x0+r*Math.cos(a),y:y0+r*Math.sin(a),vx:vx0-vc*Math.sin(a)*(side===1?-1:1),vy:vy0+vc*Math.cos(a)*(side===1?-1:1),m:mass/n,group:side})}}return this}
 centers(){let a=new Map();for(const p of this.p){let q=a.get(p.group)||{x:0,y:0,m:0};q.x+=p.m*p.x;q.y+=p.m*p.y;q.m+=p.m;a.set(p.group,q)}return [...a.values()].map(q=>({x:q.x/q.m,y:q.y/q.m,m:q.m}))}
 forces(){const root=tree(this.p),centers=this.centers();return this.p.map((p,i)=>{const a=acceleration(this.p,root,i,this.theta,this.soft);for(const q of centers){let x=q.x-p.x,y=q.y-p.y,r=Math.hypot(x,y);if(r>1e-8){const f=nfwMass(r,this.halo*q.m)/(r*r*r+this.soft**3);a.x+=x*f;a.y+=y*f}}return a})}
 step(dt=.006){dt=Math.max(.0001,Math.min(.01,dt));if(!this.a)this.a=this.forces();for(let i=0;i<this.p.length;i++){const p=this.p[i],a=this.a[i];p.vx+=a.x*dt/2;p.vy+=a.y*dt/2;p.x+=p.vx*dt;p.y+=p.vy*dt}const next=this.forces();for(let i=0;i<this.p.length;i++){const p=this.p[i];p.vx+=next[i].x*dt/2;p.vy+=next[i].y*dt/2}this.a=next;this.t+=dt}
}
return {tree,acceleration,exact,nfwMass,Galaxy}
}
if(typeof module!=="undefined")module.exports=createGalaxy();
if(typeof window!=="undefined")window.AstraGalaxy=createGalaxy();
