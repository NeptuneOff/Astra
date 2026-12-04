"use strict";
class Camera {
 constructor(){this.x=0;this.y=0;this.s=100;this.tx=0;this.ty=0;this.ts=100;this.lock=null;this.ox=0;this.oy=0;this.anchor=null;this.min=1e-10;this.max=1e13}
 clamp(s){return Math.max(this.min,Math.min(this.max,s))}
 world(x,y,w,h){return {x:this.x+(x-w/2)/this.s,y:this.y-(y-h/2)/this.s}}
 screen(x,y,w,h){return [w/2+(x-this.x)*this.s,h/2-(y-this.y)*this.s]}
 fit(bodies,w,h,instant=false){this.unlock();if(!bodies.length){this.tx=0;this.ty=0;this.ts=100}else{let l=Infinity,r=-Infinity,b=Infinity,t=-Infinity;for(const o of bodies){l=Math.min(l,o.x-o.r);r=Math.max(r,o.x+o.r);b=Math.min(b,o.y-o.r);t=Math.max(t,o.y+o.r)}this.tx=(l+r)/2;this.ty=(b+t)/2;this.ts=this.clamp(Math.min(w*.8/Math.max(r-l,1e-12),h*.8/Math.max(t-b,1e-12)))}if(instant)this.snap()}
 snap(){this.x=this.tx;this.y=this.ty;this.s=this.ts;this.anchor=null}
 unlock(){this.lock=null;this.anchor=null;this.tx=this.x;this.ty=this.y;this.ts=this.s;this.ox=0;this.oy=0}
 follow(b,close=false,w=800,h=600){this.anchor=null;this.lock=b.id;this.ox=0;this.oy=0;this.tx=b.x;this.ty=b.y;this.ts=close?this.clamp(Math.min(w,h)*.15/Math.max(b.r,1e-15)):this.s}
 pan(dx,dy){if(this.lock||this.anchor)this.unlock();this.tx=this.x-=dx/this.s;this.ty=this.y+=dy/this.s;this.ts=this.s}
 zoom(factor,x,y,w,h){if(!Number.isFinite(factor)||factor<=0)return;this.ts=this.clamp(this.ts*factor);if(this.lock){this.anchor=null;return}const a=this.world(x,y,w,h);this.anchor={x:a.x,y:a.y,dx:x-w/2,dy:y-h/2};this.tx=a.x-this.anchor.dx/this.ts;this.ty=a.y+this.anchor.dy/this.ts}
 update(dt,bodies){let a=1-Math.exp(-Math.max(0,dt)*15);if(this.lock){const b=bodies.find(q=>q.id===this.lock);if(!b)this.unlock();else{const dx=b.x-this.tx,dy=b.y-this.ty;this.x+=dx;this.y+=dy;this.tx=b.x;this.ty=b.y}}
 this.s=Math.exp(Math.log(this.s)+(Math.log(this.ts)-Math.log(this.s))*a);if(Math.abs(Math.log(this.ts/this.s))<1e-7)this.s=this.ts;
 if(this.anchor){this.x=this.anchor.x-this.anchor.dx/this.s;this.y=this.anchor.y+this.anchor.dy/this.s;if(this.s===this.ts)this.anchor=null}else{this.x+=(this.tx-this.x)*a;this.y+=(this.ty-this.y)*a}
 }
 restore(data){if(!data||![data.x,data.y,data.s].every(Number.isFinite)||data.s<=0)return false;this.unlock();this.tx=data.x;this.ty=data.y;this.ts=this.clamp(data.s);this.snap();return true}
}
if(typeof module!=="undefined")module.exports=Camera;
if(typeof window!=="undefined")window.AstraCamera=Camera;
