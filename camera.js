"use strict";
class Camera {
 constructor(){this.x=0;this.y=0;this.s=100;this.tx=0;this.ty=0;this.ts=100;this.lock=null;this.ox=0;this.oy=0;this.anchor=null;this.angle=0;this.min=1e-10;this.max=1e13}
 clamp(s){return Math.max(this.min,Math.min(this.max,s))}
 offset(dx,dy,s=this.s){const c=Math.cos(this.angle),z=Math.sin(this.angle);return {x:(dx*c+dy*z)/s,y:(dx*z-dy*c)/s}}
 world(x,y,w,h){const p=this.offset(x-w/2,y-h/2);return {x:this.x+p.x,y:this.y+p.y}}
 screen(x,y,w,h){const dx=x-this.x,dy=y-this.y,c=Math.cos(this.angle),z=Math.sin(this.angle);return [w/2+(dx*c+dy*z)*this.s,h/2-(-dx*z+dy*c)*this.s]}
 orient(a){if(Number.isFinite(a)&&Math.abs(this.angle-a)>1e-12){this.angle=a;this.anchor=null;if(!this.lock){this.tx=this.x;this.ty=this.y}}}
 fit(bodies,w,h,instant=false){this.unlock();this.angle=0;if(!bodies.length){this.tx=0;this.ty=0;this.ts=100}else{let l=Infinity,r=-Infinity,b=Infinity,t=-Infinity;for(const o of bodies){l=Math.min(l,o.x-o.r);r=Math.max(r,o.x+o.r);b=Math.min(b,o.y-o.r);t=Math.max(t,o.y+o.r)}this.tx=(l+r)/2;this.ty=(b+t)/2;this.ts=this.clamp(Math.min(w*.8/Math.max(r-l,1e-12),h*.8/Math.max(t-b,1e-12)))}if(instant)this.snap()}
 snap(){this.x=this.tx;this.y=this.ty;this.s=this.ts;this.anchor=null}
 unlock(){this.lock=null;this.anchor=null;this.tx=this.x;this.ty=this.y;this.ts=this.s;this.ox=0;this.oy=0}
 follow(b,close=false,w=800,h=600){this.anchor=null;this.lock=b.id;this.ox=0;this.oy=0;this.tx=b.x;this.ty=b.y;this.ts=close?this.clamp(Math.min(w,h)*.15/Math.max(b.r,1e-15)):this.s}
 pan(dx,dy){if(this.lock||this.anchor)this.unlock();const p=this.offset(dx,dy);this.tx=this.x-=p.x;this.ty=this.y-=p.y;this.ts=this.s}
 zoom(factor,x,y,w,h){if(!Number.isFinite(factor)||factor<=0)return;this.ts=this.clamp(this.ts*factor);if(this.lock){this.anchor=null;return}const a=this.world(x,y,w,h);this.anchor={x:a.x,y:a.y,dx:x-w/2,dy:y-h/2};const p=this.offset(this.anchor.dx,this.anchor.dy,this.ts);this.tx=a.x-p.x;this.ty=a.y-p.y}
 update(dt,bodies){let a=1-Math.exp(-Math.max(0,dt)*15);if(this.lock){const b=bodies.find(q=>q.id===this.lock);if(!b)this.unlock();else{const dx=b.x-this.tx,dy=b.y-this.ty;this.x+=dx;this.y+=dy;this.tx=b.x;this.ty=b.y}}
 this.s=Math.exp(Math.log(this.s)+(Math.log(this.ts)-Math.log(this.s))*a);if(Math.abs(Math.log(this.ts/this.s))<1e-7)this.s=this.ts;
 if(this.anchor){const p=this.offset(this.anchor.dx,this.anchor.dy);this.x=this.anchor.x-p.x;this.y=this.anchor.y-p.y;if(this.s===this.ts)this.anchor=null}else{this.x+=(this.tx-this.x)*a;this.y+=(this.ty-this.y)*a}
 }
 restore(data){if(!data||![data.x,data.y,data.s].every(Number.isFinite)||data.s<=0)return false;this.unlock();this.tx=data.x;this.ty=data.y;this.ts=this.clamp(data.s);this.angle=Number.isFinite(data.angle)?data.angle:0;this.snap();return true}
}
if(typeof module!=="undefined")module.exports=Camera;
if(typeof window!=="undefined")window.AstraCamera=Camera;
