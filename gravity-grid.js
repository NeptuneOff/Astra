"use strict";
function createGravityGrid(P){
 const SI=P.G*P.AU/(P.DAY*P.DAY),clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
 // Project all material, including diffuse ejecta, into bounded mass cells.
 // Cell centres of mass and RMS radii soften the visual field approximation.
 function sources(p,cam,w,h,res=12,smooth=false){
  const cells=new Map(),cs=Math.cos(cam.angle)*cam.s,sn=Math.sin(cam.angle)*cam.s;
  for(let i=0;i<p.length;i+=10){const m=p[i],dx=p[i+1]-cam.x,dy=p[i+2]-cam.y,x=w/2+dx*cs+dy*sn,y=h/2+dx*sn-dy*cs,s=p[i+6]*cam.s*.4;if(!(m>0)||![x,y,s].every(Number.isFinite))continue;
   const deposit=(ix,iy,weight)=>{const mass=m*weight;if(!(mass>0))return;const key=(clamp(ix,-1,res)+1)*(res+2)+clamp(iy,-1,res)+1;
   let a=cells.get(key);if(!a){a={m:0,x:0,y:0,var:0};cells.set(key,a)}const total=a.m+mass,ox=x-a.x,oy=y-a.y,ratio=mass/total;a.x+=ox*ratio;a.y+=oy*ratio;a.var+=mass*s*s+mass*a.m/total*(ox*ox+oy*oy);a.m=total};
   const u=clamp(x/w*res-.5,-1,res),v=clamp(y/h*res-.5,-1,res),ix=Math.floor(u),iy=Math.floor(v),fx=u-ix,fy=v-iy;
   if(smooth){deposit(ix,iy,(1-fx)*(1-fy));deposit(ix+1,iy,fx*(1-fy));deposit(ix,iy+1,(1-fx)*fy);deposit(ix+1,iy+1,fx*fy)}else deposit(Math.floor(x/w*res),Math.floor(y/h*res),1)
  }
  return [...cells.values()].map(a=>({m:a.m,x:a.x,y:a.y,soft2:Math.max(4,a.var/a.m)}))
 }
 function field(x,y,src,scale){let ax=0,ay=0;for(const q of src){const dx=q.x-x,dy=q.y-y,d2=dx*dx+dy*dy+q.soft2,k=q.m/(d2*Math.sqrt(d2));ax+=k*dx;ay+=k*dy}const k=SI*scale*scale;return [ax*k,ay*k]}
 // Bound the displacement Jacobian below unity to prevent folded grid cells.
 function prepareWarp(src,scale,spacing,strength){const softened=src.map(q=>({...q,soft2:Math.max(q.soft2,(spacing*.65)**2)})),k=SI*scale*scale;
  const gradient=softened.reduce((sum,q)=>sum+k*q.m/(q.soft2*Math.sqrt(q.soft2)),0),amplitude=spacing*.68*clamp(strength,0,2),normalization=Math.max(2,gradient*amplitude/.75);
  return {src:softened,amplitude:Number.isFinite(amplitude)?amplitude:0,normalization,scale}
 }
 function warp(x,y,src,scale,spacing,strength,prepared=null){if(strength<=0||!src.length)return [x,y];const q=prepared||prepareWarp(src,scale,spacing,strength),[ax,ay]=field(x,y,q.src,q.scale),a=Math.hypot(ax,ay);if(!a||!Number.isFinite(a))return [x,y];const k=q.amplitude/(a+q.normalization);return [x+ax*k,y+ay*k]}
 function mesh(p,cam,w,h,strength=1,eco=false){
  const src=strength>0?sources(p,cam,w,h,eco?8:12,true):[],target=eco?72:54,raw=target/cam.s,base=10**Math.floor(Math.log10(raw)),spacing=[base,base*2,base*5,base*10].reduce((a,b)=>Math.abs(Math.log(b/raw))<Math.abs(Math.log(a/raw))?b:a)*cam.s;
  const c=Math.cos(cam.angle),s=Math.sin(cam.angle),phaseX=((w/2-cam.x*cam.s)%spacing+spacing)%spacing,phaseY=((h/2+cam.y*cam.s)%spacing+spacing)%spacing;
  const prepared=prepareWarp(src,cam.s,spacing,strength),extent=Math.hypot(w,h),x0=w/2-extent,y0=h/2-extent,x1=w/2+extent,y1=h/2+extent,margin=spacing*2,step=spacing/(eco?4:8),lines=[];
  const rotated=Math.abs(cam.angle)>1e-10,l=rotated?x0:-margin,r=rotated?x1:w+margin,b=rotated?y0:-margin,t=rotated?y1:h+margin;
  const project=(x,y)=>{const dx=x-w/2,dy=y-h/2,xx=w/2+dx*c-dy*s,yy=h/2+dx*s+dy*c;return warp(xx,yy,src,cam.s,spacing,strength,prepared)};
  function line(fixed,vertical){const phase=vertical?phaseY:phaseX,start=phase+Math.floor(((vertical?b:l)-phase)/step)*step,end=vertical?t:r,n=Math.ceil((end-start)/step),points=new Float32Array((n+1)*2);for(let i=0;i<=n;i++){const u=start+i*step,q=vertical?project(fixed,u):project(u,fixed);points[i*2]=q[0];points[i*2+1]=q[1]}lines.push(points)}
  for(let x=phaseX+Math.floor((l-phaseX)/spacing)*spacing;x<=r;x+=spacing)line(x,true);
  for(let y=phaseY+Math.floor((b-phaseY)/spacing)*spacing;y<=t;y+=spacing)line(y,false);
  return {lines,spacing,sourceCount:src.length}
 }
 return {sources,field,warp,mesh}
}
if(typeof module!=="undefined")module.exports=createGravityGrid(require("./physics.js"));
if(typeof window!=="undefined")window.AstraGravityGrid=createGravityGrid(window.AstraPhysics);
