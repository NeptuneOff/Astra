"use strict";
(function(){
 const material=typeof window!=="undefined"?window.AstraFluid.materials.map(q=>q.color):[],heat=Array.from({length:24},(_,i)=>"hsl("+(220-220*i/23)+" 90% 60%)");
 function sprite(color,smooth){const c=document.createElement("canvas");c.width=c.height=64;const x=c.getContext("2d");const g=x.createRadialGradient(32,32,0,32,32,31);g.addColorStop(0,color);g.addColorStop(smooth?.48:.78,color);g.addColorStop(smooth?.82:.94,color+"");g.addColorStop(1,"transparent");x.fillStyle=g;x.beginPath();x.arc(32,32,31,0,Math.PI*2);x.fill();return c}
 class MarkerMotion{
 constructor(duration=160){this.duration=duration;this.states=new Map()}
 clear(){this.states.clear()}
 sample(s,now){const u=Math.max(0,Math.min(1,(now-s.start)/this.duration)),k=u*u*(3-2*u);return {x:s.x0+(s.x-s.x0)*k,y:s.y0+(s.y-s.y0)*k,r:s.r0+(s.r-s.r0)*k,active:u<1&&(s.x0!==s.x||s.y0!==s.y||s.r0!==s.r)}}
 update(groups,now){const alive=new Set();let active=false;const markers=groups.map((g,i)=>{const id=g.id??i,old=this.states.get(id);alive.add(id);let s=old;if(!s){s={x0:g.x,y0:g.y,r0:g.r,x:g.x,y:g.y,r:g.r,start:now};this.states.set(id,s)}else if(s.x!==g.x||s.y!==g.y||s.r!==g.r){const a=this.sample(s,now);s={x0:a.x,y0:a.y,r0:a.r,x:g.x,y:g.y,r:g.r,start:now};this.states.set(id,s)}const a=this.sample(s,now);active=active||a.active;return a});for(const id of this.states.keys())if(!alive.has(id))this.states.delete(id);return {markers,active}}
}
 class OverlayMotion{
 constructor(tau=100){this.tau=tau;this.states=new Map();this.last=null}
 clear(){this.states.clear();this.last=null}
 update(entries,now,scale=1){
  const dt=this.last===null?0:Math.max(0,Math.min(500,now-this.last));this.last=now;const alive=new Set();let active=false;
  const values=entries.map(({id,target,tolerance,angleIndex=-1})=>{
   alive.add(id);let s=this.states.get(id);
   if(!s){s={value:target.slice(),velocity:target.map(()=>0),target:target.slice()};this.states.set(id,s)}
   else{
    for(let i=0;i<target.length;i++){
     const w=1/(this.tau*scale),d=s.value[i]-s.target[i],v=s.velocity[i],k=v+w*d,z=Math.exp(-w*dt);
     s.value[i]=s.target[i]+(d+k*dt)*z;s.velocity[i]=(v-w*k*dt)*z;
     let t=target[i];if(i===angleIndex)t=s.value[i]+Math.atan2(Math.sin(2*(t-s.value[i])),Math.cos(2*(t-s.value[i])))/2;
     s.target[i]=t;
     const eps=tolerance[i];if(Math.abs(s.value[i]-t)<=eps&&Math.abs(s.velocity[i])*this.tau<=eps){s.value[i]=t;s.velocity[i]=0}else active=true
    }
   }
   return s.value.slice()
  });
  for(const id of this.states.keys())if(!alive.has(id))this.states.delete(id);
  return {values,active}
 }
}
 function orbitEllipse(g,host,G){
 if(!g||!host||g===host||!g.bound||!host.bound||![g.x,g.y,g.vx,g.vy,g.m,g.r,host.x,host.y,host.vx,host.vy,host.m,host.r,G].every(Number.isFinite))return null;
 const x=g.x-host.x,y=g.y-host.y,vx=g.vx-host.vx,vy=g.vy-host.vy,r=Math.hypot(x,y),mu=G*(g.m+host.m);
 if(!(mu>0&&r>g.r+host.r))return null;
 const v2=vx*vx+vy*vy,dot=x*vx+y*vy,energy=v2/2-mu/r,h=x*vy-y*vx;
 if(!(energy<0)||Math.abs(h)<=1e-12*Math.sqrt(mu*r))return null;
 const a=-mu/(2*energy),ex=((v2-mu/r)*x-dot*vx)/mu,ey=((v2-mu/r)*y-dot*vy)/mu,e=Math.hypot(ex,ey),b=a*Math.sqrt(Math.max(0,1-e*e)),angle=e>1e-10?Math.atan2(ey,ex):Math.atan2(y,x);
 if(!(e<1&&a>0&&b>0)||![a,b,angle].every(Number.isFinite))return null;
 return {a,b,e,angle,x:host.x-a*ex,y:host.y-a*ey,collision:a*(1-e)<=g.r+host.r};
}
 // Osculating conic in the dominant aggregate's instantaneous rest frame.
 // Unlike an ellipse-only display, this also represents unbound flybys.
 function orbitConic(g,host,G){
  if(!g||!host||g===host||![g.x,g.y,g.vx,g.vy,g.m,g.r,host.x,host.y,host.vx,host.vy,host.m,host.r,G].every(Number.isFinite))return null;
  const x=g.x-host.x,y=g.y-host.y,vx=g.vx-host.vx,vy=g.vy-host.vy,r=Math.hypot(x,y),mu=G*(g.m+host.m);
  if(!(mu>0&&r>0))return null;
  const h=x*vy-y*vx,v2=vx*vx+vy*vy,dot=x*vx+y*vy,p=h*h/mu,ex=((v2-mu/r)*x-dot*vx)/mu,ey=((v2-mu/r)*y-dot*vy)/mu,e=Math.hypot(ex,ey);
  if(!(p>r*1e-12)||![p,ex,ey,e].every(Number.isFinite))return null;
  return {x:host.x,y:host.y,p,ex,ey,r,collision:p/(1+e)<=g.r+host.r,closed:e<1}
 }
 function conicPoints(e,limit,segments=160){
  const ecc=Math.hypot(e.ex,e.ey),angle=Math.atan2(e.ey,e.ex),c=Math.cos(angle),s=Math.sin(angle);
  if(!(limit>0&&e.p>0))return [];
  const bound=ecc<1,apo=bound?e.p/Math.max(1e-15,1-ecc):Infinity;
  let extent=Math.PI;if(apo>limit){if(ecc<1e-12||e.p/(1+ecc)>limit)return [];extent=Math.acos(Math.max(-1,Math.min(1,(e.p/limit-1)/ecc)))}
  const out=[];for(let i=0;i<=segments;i++){const t=-extent+2*extent*i/segments,den=1+ecc*Math.cos(t);if(den<=0)continue;const r=e.p/den,u=r*Math.cos(t),v=r*Math.sin(t);out.push([e.x+u*c-v*s,e.y+u*s+v*c])}return out
 }
 function reprojectGrid(old,mesh,key,u=1){
  const a=old.lattice,b=mesh.lattice,k=old.key,ratio=key[2]/k[2],angle=key[5]-k[5],cs=Math.cos(angle)*ratio,sn=Math.sin(angle)*ratio,dx=k[3]-key[3],dy=k[4]-key[4],c=Math.cos(key[5])*key[2],s=Math.sin(key[5])*key[2],tx=key[0]/2+dx*c+dy*s,ty=key[1]/2+dx*s-dy*c;
  let changed=false;
  const from=mesh.lines.map((line,index)=>{
   const vertical=index<mesh.verticalCount,j=vertical?index:index-mesh.verticalCount,fixed=(vertical?b.x:b.y)+j*b.sub,oldBase=vertical?a.x:a.y,oldLine=(fixed-oldBase)/a.sub;
   if(!Number.isInteger(oldLine)||oldLine<0||oldLine>=(vertical?old.verticalCount:old.lines.length-old.verticalCount))return line;
   const id=vertical?oldLine:old.verticalCount+oldLine,prev=old.lines[id],prior=old.from?.[id],shift=(vertical?b.y-a.y:b.x-a.x),out=new Float32Array(line.length);
   for(let i=0;i<line.length;i+=2){const q=i+shift*2;if(q<0||q+1>=prev.length){out[i]=line[i];out[i+1]=line[i+1];continue}
    const x=(prior&&u<1?prior[q]+(prev[q]-prior[q])*u:prev[q])-k[0]/2,y=(prior&&u<1?prior[q+1]+(prev[q+1]-prior[q+1])*u:prev[q+1])-k[1]/2;
    out[i]=tx+x*cs-y*sn;out[i+1]=ty+x*sn+y*cs;if(Math.abs(out[i]-line[i])>.05||Math.abs(out[i+1]-line[i+1])>.05)changed=true
   }return out
  });
  return changed?from:null
 }
 // Position-only snapshot interpolation. No extrapolation; no simulation
 // state or particle attributes are changed. All origins retain Float64.
 class ParticleMotion{
  constructor(){this.target=null;this.from=null;this.arrival=null;this.start=0;this.duration=0;this.active=false}
  clear(){this.target=null;this.active=false;this.arrival=null}
  fraction(now){return this.active?Math.max(0,Math.min(1,(now-this.start)/this.duration)):1}
  push(previous,next,now,enabled=true){
   const oldTarget=this.target,oldArrival=this.arrival,u=this.fraction(now),oldFrom=this.from;
   this.target=next;this.arrival=now;this.active=false;
   if(!enabled||!next.length||previous.length!==next.length||previous===next)return false;
   // Same population alone is insufficient: chemistry or topology may have
   // changed while a batch was running. Snap instead of mixing identities.
   for(let i=0;i<next.length;i+=10)if(previous[i]!==next[i]||previous[i+6]!==next[i+6]||previous[i+9]!==next[i+9])return false;
   const n=next.length/5;let from=this.from;if(!from||from.length!==n)from=new Float64Array(n);
   const continuous=oldTarget===previous&&u<1&&oldFrom?.length===n;let moved=false;
   for(let i=0,j=0;i<next.length;i+=10,j+=2){
    const x=continuous?oldFrom[j]+(previous[i+1]-oldFrom[j])*u:previous[i+1],y=continuous?oldFrom[j+1]+(previous[i+2]-oldFrom[j+1])*u:previous[i+2];
    from[j]=x;from[j+1]=y;if(x!==next[i+1]||y!==next[i+2])moved=true
   }
   this.from=from;this.start=now;this.duration=Math.max(16,Math.min(90,.8*(oldArrival===null?50:Math.max(1,now-oldArrival))));this.active=moved;return moved
  }
  sample(now,target){const alpha=target===this.target?this.fraction(now):1;if(alpha>=1){if(target===this.target)this.active=false;return {from:null,alpha:1}}return {from:this.from,alpha}}
 }
 class Renderer{
 constructor(canvas){this.canvas=canvas;this.ctx=canvas.getContext("2d",{alpha:false});this.w=1;this.h=1;this.ratio=1;this.sky=document.createElement("canvas");this.matterLayer=document.createElement("canvas");this.matterCtx=this.matterLayer.getContext("2d");this.matterKey=null;this.matterParticles=null;this.atlas={};for(const style of ["smooth","grains"])this.atlas[style]={material:material.map(c=>sprite(c,style==="smooth")),heat:heat.map(c=>sprite(c,style==="smooth"))};this.samples=[];this.frameMs=0;this.quality="auto";this.last=0;this.factor=1;this.visible=0;this.drawFPS=0;this.frameCount=0;this.fpsAt=performance.now();this.drawKey=null;this.drawnParticles=null;this.drawnGroups=null;this.idleSkips=0;this.surface=null;this.surfaceFailed=false;this.surfaceBackend="Sprites 2D";this.surfaceCost=0;this.surfaceSlow=0;this.markerMotion=new OverlayMotion(48);this.orbitMotion=new OverlayMotion(95);this.markerAnimating=false;this.orbitAnimating=false;this.displayMarkers=[];this.displayOrbits=[];this.particleMotion=new ParticleMotion()}
 resize(quality=this.quality){if(quality!==this.quality){this.surfaceFailed=false;this.surfaceSlow=0;this.surfaceCost=0;this.drawKey=null}this.quality=quality;const b=this.canvas.getBoundingClientRect();this.w=Math.max(1,b.width);this.h=Math.max(1,b.height);this.ratio=quality==="eco"?1:Math.max(.7,Math.min(devicePixelRatio||1,2)*(quality==="auto"?this.factor:1));const w=Math.round(this.w*this.ratio),h=Math.round(this.h*this.ratio);if(this.canvas.width===w&&this.canvas.height===h&&this.sky.width===w&&this.sky.height===h)return;this.drawKey=null;this.canvas.width=this.sky.width=this.matterLayer.width=w;this.canvas.height=this.sky.height=this.matterLayer.height=h;this.matterKey=null;this.ctx.setTransform(w/this.w,0,0,h/this.h,0,0);this.matterCtx.setTransform(w/this.w,0,0,h/this.h,0,0);const s=this.sky.getContext("2d");s.fillStyle="#050914";s.fillRect(0,0,w,h);let seed=123456;const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};for(let i=0;i<220;i++){const x=random()*w,y=random()*h,a=random();s.fillStyle="rgba(170,192,218,"+(.08+.45*a)+")";s.fillRect(x,y,a>.98?2:1,a>.98?2:1)}}
 gridPath(lines,from=null,u=1){const path=new Path2D();for(let j=0;j<lines.length;j++){const line=lines[j],old=from?.[j];const point=i=>old?old[i]+(line[i]-old[i])*u:line[i];path.moveTo(point(0),point(1));for(let i=2;i<line.length;i+=2)path.lineTo(point(i),point(i+1))}return path}
 gridBlend(g,now){const u=Math.max(0,Math.min(1,(now-g.last)/g.duration));return u*u*(3-2*u)}
 // Match the same world-grid vertices, even if the cached camera has moved.
 drawGravityGrid(now,p,cam,strength){
  const eco=this.quality==="eco",old=this.gridCache,target=eco?72:54,live=[this.w,this.h,cam.s,cam.x,cam.y,cam.angle,strength,eco],interval=eco?180:85;
  const px=old?old.worldSpacing*cam.s:0,changeLOD=!old||eco!==old.key[7]||px<target*.58||px>target*1.65;
  const rebase=!old||changeLOD||old.key[0]!==live[0]||old.key[1]!==live[1]||Math.abs(Math.log(cam.s/old.key[2]))>.17||Math.hypot(cam.x-old.key[3],cam.y-old.key[4])*cam.s>px*.8||Math.abs(cam.angle-old.key[5])>.10;
  const changedStrength=old&&strength!==old.key[6];
  if(rebase||changedStrength||old.p!==p&&now-old.last>=interval){
   const key=rebase?live:[...old.key];key[6]=strength;
   const anchor={x:key[3],y:key[4],s:key[2],angle:key[5]},mesh=window.AstraGravityGrid.mesh(p,anchor,key[0],key[1],strength,eco,changeLOD?0:old.worldSpacing),worldSpacing=mesh.spacing/key[2];
   const from=old&&!changeLOD&&old.lattice.sub===mesh.lattice.sub?reprojectGrid(old,mesh,key,this.gridBlend(old,now)):null;
   this.gridCache={...mesh,key,p,last:now,worldSpacing,from,duration:eco?155:80,path:this.gridPath(mesh.lines)}
  }
  const ctx=this.ctx,g=this.gridCache,u=g.from?this.gridBlend(g,now):1;this.gridAnimating=!!g.from&&u<1;
  const path=this.gridAnimating?this.gridPath(g.lines,g.from,u):g.path;if(!this.gridAnimating)g.from=null;
  const k=g.key,ratio=cam.s/k[2],angle=cam.angle-k[5],dx=k[3]-cam.x,dy=k[4]-cam.y,cs=Math.cos(cam.angle)*cam.s,sn=Math.sin(cam.angle)*cam.s;
  ctx.save();ctx.translate(this.w/2+dx*cs+dy*sn,this.h/2+dx*sn-dy*cs);ctx.rotate(angle);ctx.scale(ratio,ratio);ctx.translate(-k[0]/2,-k[1]/2);
  ctx.strokeStyle=strength?"#547e9a9c":"#33485e77";ctx.lineWidth=1/ratio;ctx.lineJoin="round";ctx.lineCap="round";ctx.miterLimit=1;ctx.stroke(path);ctx.restore()
 }
 resetAggregateMarkers(){this.markerMotion.clear();this.orbitMotion.clear();this.markerAt=null;this.markerGroups=null;this.markerAnimating=false;this.orbitAnimating=false;this.displayMarkers=[];this.displayOrbits=[];this.gridCache=null;this.gridAnimating=false;this.drawKey=null}
 prepareMarkers(now,cam,groups,labels=true){
  if(this.markerAt===now&&this.markerGroups===groups)return;
  this.markerAt=now;this.markerGroups=groups;
  const eps=Math.max(1e-15,.04/cam.s),motion=this.markerMotion.update(groups.map((g,i)=>({id:g.id??i,target:[g.x,g.y,Math.log(Math.max(1e-30,g.r))],tolerance:[eps,eps,5e-5]})),now);
  this.displayMarkers=motion.values.map(([x,y,r],i)=>({id:groups[i].id,x,y,r:Math.exp(r)}));this.markerAnimating=motion.active&&(labels||!!this.markerFollowing)
 }
 updateOrbits(now,cam,options){
  if(!options.orbits){this.orbitMotion.clear();this.orbitAnimating=false;this.displayOrbits=[];return}
  const host=options.groups.find(g=>g.bound)||options.groups[0];if(!host){this.orbitMotion.clear();this.orbitAnimating=false;this.displayOrbits=[];return}
  const valid=[];for(const g of options.groups){if(options.trailBoundOnly&&!g.bound)continue;const orbit=orbitConic(g,host,options.G);if(orbit)valid.push({g,orbit})}
  const eps=Math.max(1e-15,.06/cam.s),entries=valid.map(({g,orbit:e})=>({id:(host.id??0)+":"+(g.id??options.groups.indexOf(g)),target:[e.x,e.y,Math.log(e.p),e.ex,e.ey],tolerance:[eps,eps,1e-4,1e-5,1e-5]})),motion=this.orbitMotion.update(entries,now);
  this.orbitAnimating=motion.active;this.displayOrbits=valid.map(({g,orbit:e},i)=>{const [x,y,p,ex,ey]=motion.values[i];return {g,orbit:{...e,x,y,p:Math.exp(p),ex,ey}}})
 }
 drawOrbits(ctx,cam,options){
  if(!options.orbits)return;
  const host=options.groups.find(g=>g.bound)||options.groups[0];if(!host)return;
  const selected=options.groups[options.selected],limit=options.trailCount??8,valid=options.animatedOrbits?this.displayOrbits:options.groups.filter(g=>!options.trailBoundOnly||g.bound).map(g=>({g,orbit:orbitConic(g,host,options.G)})).filter(q=>q.orbit);
  const visible=valid.slice(0,limit),chosen=valid.find(q=>q.g===selected);if(chosen&&!visible.includes(chosen))visible[visible.length-1]=chosen;
  ctx.save();ctx.setLineDash([6,4]);ctx.lineCap="round";ctx.lineJoin="round";
  for(const {g,orbit:e} of visible){const active=g===selected,range=Math.max(2*e.r,3*Math.hypot(this.w,this.h)/cam.s,Math.hypot(e.x-(cam.x??0),e.y-(cam.y??0))+2*Math.hypot(this.w,this.h)/cam.s),points=conicPoints(e,range,this.quality==="eco"?96:192);if(points.length<2)continue;
   ctx.strokeStyle=e.collision?"#ffb075":active?"#c5fff7":"hsl("+((g.id??0)*137.508%360)+" 80% 73%)";ctx.globalAlpha=active?.98:.78;ctx.lineWidth=active?2:1.35;ctx.beginPath();let started=false;for(const point of points){const [x,y]=cam.screen(point[0],point[1],this.w,this.h);if(!Number.isFinite(x)||!Number.isFinite(y)||Math.abs(x)>1e8||Math.abs(y)>1e8){started=false;continue}if(started)ctx.lineTo(x,y);else{ctx.moveTo(x,y);started=true}}ctx.stroke()
  }
  ctx.restore()
 }
 drawTrails(ctx,cam,options){
 if(!options.trails)return;
 const selected=options.groups[options.selected],limit=options.trailCount??8,length=options.trailLength??128;
 const candidates=options.groups.filter(g=>g.trail?.length>1&&(!options.trailBoundOnly||g.bound)),visible=candidates.slice(0,limit);
 if(selected&&candidates.includes(selected)&&!visible.includes(selected))visible[visible.length-1]=selected;
 ctx.save();ctx.lineJoin="round";ctx.lineCap="round";
 for(const g of visible){const points=g.trail.slice(-length),active=g===selected,hue=(g.id*137.508)%360;
  ctx.strokeStyle=active?"#b6fff5":"hsl("+hue+" 75% 65%)";ctx.lineWidth=active?1.8:1;ctx.setLineDash(g.bound?[]:[4,4]);
  const xy=points.map(p=>cam.screen(p[0],p[1],this.w,this.h));for(let start=0;start<xy.length-1;){const end=Math.min(xy.length-1,start+Math.max(1,Math.ceil(xy.length/8)));ctx.globalAlpha=(active?.95:.7)*(.15+.85*end/(xy.length-1));ctx.beginPath();ctx.moveTo(...xy[start]);for(let i=start+1;i<=end;i++)ctx.lineTo(...xy[i]);ctx.stroke();start=end}
  const last=xy[xy.length-1],now=cam.screen(g.x,g.y,this.w,this.h);ctx.globalAlpha=active?.95:.7;ctx.beginPath();ctx.moveTo(...last);ctx.lineTo(...now);ctx.stroke()
 }
 ctx.restore()
 }
 draw(now,p,cam,options){const interval=this.quality==="eco"?32:15;if(now-this.last<interval-2)return;this.last=now;const motion=this.particleMotion.sample(now,p),visualFrom=motion.from,visualAlpha=motion.alpha;const key=[visualAlpha,cam.x,cam.y,cam.s,cam.angle,options.style,options.color,options.join,options.grid,options.gridWarp,options.gridStrength,options.labels,options.trails,options.orbits,options.trailLength,options.trailCount,options.trailBoundOnly,options.selected,options.drag?.x,options.drag?.y,options.drag?.tx,options.drag?.ty,this.quality];const gc=this.gridCache,gridDue=options.grid&&gc&&gc.p!==p&&now-gc.last>=(this.quality==="eco"?180:85);if(!gridDue&&!(options.grid&&this.gridAnimating)&&!this.markerAnimating&&!this.orbitAnimating&&this.drawnParticles===p&&this.drawnGroups===options.groups&&this.drawKey&&key.every((v,i)=>v===this.drawKey[i])){this.idleSkips++;if(now-this.fpsAt>=1000){this.drawFPS=this.frameCount*1000/(now-this.fpsAt);this.fpsAt=now;this.frameCount=0}return}this.drawKey=key;this.drawnParticles=p;this.drawnGroups=options.groups;this.prepareMarkers(now,cam,options.groups,options.labels);this.updateOrbits(now,cam,options);const t=performance.now(),ctx=this.ctx,w=this.w,h=this.h;ctx.drawImage(this.sky,0,0,w,h);const cs=Math.cos(cam.angle)*cam.s,sn=Math.sin(cam.angle)*cam.s,xx=w/2,yy=h/2;
 if(options.grid)this.drawGravityGrid(now,p,cam,options.gridWarp===false?0:options.gridStrength??1);

 const matterKey=[visualAlpha,cam.x,cam.y,cam.s,cam.angle,options.style,options.color,options.join,this.quality,this.factor];const sameMatter=this.matterParticles===p&&this.matterKey&&matterKey.every((v,i)=>v===this.matterKey[i]);
 if(!sameMatter){const mc=this.matterCtx;mc.clearRect(0,0,w,h);let visible=0,rendered=false;const wantsSurface=options.style==="surface"&&this.quality!=="eco";
 if(wantsSurface&&!this.surfaceFailed){try{if(!this.surface)this.surface=new window.AstraSurface();if(this.quality==="auto"&&this.surface.software)throw Error("GPU graphique logiciel");const start=performance.now();visible=this.surface.draw(p,cam,w,h,this.ratio,{...options,motion,eco:this.quality==="auto"&&this.factor<.85});mc.drawImage(this.surface.canvas,0,0,w,h);this.surfaceCost=.8*this.surfaceCost+.2*(performance.now()-start);this.surfaceBackend="WebGL2 · surface continue";rendered=true;
 if(this.quality==="auto"&&this.surfaceCost>20){if(++this.surfaceSlow>=6){this.surfaceFailed=true;this.surfaceBackend="Sprites 2D · GPU graphique lent"}}else this.surfaceSlow=0;
 }catch(e){this.surfaceFailed=true;this.surfaceBackend=this.surface?.software?"Sprites 2D · GPU logiciel":"Sprites 2D · repli graphique"}}
 if(!rendered){const smooth=options.style!=="grains",atlas=this.atlas[smooth?"smooth":"grains"][options.color];if(!this.surfaceFailed)this.surfaceBackend=this.quality==="eco"&&options.style==="surface"?"Sprites 2D · économique":"Sprites 2D";for(let i=0;i<p.length;i+=10){const j=i/5,wx=visualFrom?visualFrom[j]+(p[i+1]-visualFrom[j])*visualAlpha:p[i+1],wy=visualFrom?visualFrom[j+1]+(p[i+2]-visualFrom[j+1])*visualAlpha:p[i+2],dx=wx-cam.x,dy=wy-cam.y,x=xx+dx*cs+dy*sn,y=yy+dx*sn-dy*cs,r=Math.max(.85,Math.min(96,p[i+6]*cam.s*(smooth?.83:.44)));if(x<-r||y<-r||x>w+r||y>h+r)continue;const k=options.color==="heat"?Math.round(Math.min(1,p[i+5]/p[i+8]*4)*23):p[i+9];mc.drawImage(atlas[k],x-r,y-r,2*r,2*r);visible++}}

 this.visible=visible;this.matterKey=matterKey;this.matterParticles=p;}
 ctx.drawImage(this.matterLayer,0,0,w,h);
 this.drawOrbits(ctx,cam,{...options,animatedOrbits:true});
 this.drawTrails(ctx,cam,options);
 if(options.labels){ctx.font="11px system-ui";ctx.textAlign="center";for(let i=0;i<options.groups.length;i++){const g=options.groups[i],v=this.displayMarkers[i],x=xx+(v.x-cam.x)*cs+(v.y-cam.y)*sn,y=yy+(v.x-cam.x)*sn-(v.y-cam.y)*cs,r=Math.max(12,v.r*cam.s);if(x+r<0||x-r>w||y+r<0||y-r>h||r>Math.max(w,h)*3)continue;ctx.strokeStyle=i===options.selected?"#8bdcd4":"#8ca7bb55";ctx.lineWidth=1;ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.stroke();ctx.fillStyle=i===options.selected?"#b6fff5":"#a8bccc";ctx.fillText("A"+(g.id??i+1)+(g.orbit?.candidate?" · satellite":""),x,y-r-6)}}
 if(options.drag){const a=options.drag;ctx.strokeStyle="#8bdcd4";ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(a.tx,a.ty);ctx.stroke()}
 this.frameMs=.9*this.frameMs+.1*(performance.now()-t);this.frameCount++;if(now-this.fpsAt>=1000){this.drawFPS=this.frameCount*1000/(now-this.fpsAt);this.fpsAt=now;this.frameCount=0;if(this.quality==="auto"){const old=this.factor;if(this.frameMs>15)this.factor=Math.max(.7,this.factor-.1);else if(this.frameMs<7)this.factor=Math.min(1,this.factor+.05);if(old!==this.factor)this.resize()}}
 }
 }
 if(typeof module!=="undefined"){module.exports=MarkerMotion;module.exports.orbitEllipse=orbitEllipse;module.exports.reprojectGrid=reprojectGrid;module.exports.orbitConic=orbitConic;module.exports.conicPoints=conicPoints;module.exports.OverlayMotion=OverlayMotion;module.exports.ParticleMotion=ParticleMotion}
 if(typeof window!=="undefined"){window.AstraSPHRenderer=Renderer;window.AstraMarkerMotion=MarkerMotion;window.AstraParticleMotion=ParticleMotion}
})();