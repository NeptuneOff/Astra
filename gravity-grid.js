"use strict";
function createGravityGrid(P){
 const SI=P.G*P.AU/(P.DAY*P.DAY),clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
 // Project all material, including diffuse ejecta, into bounded mass cells.
 // Cell centres of mass and RMS radii soften the visual field approximation.
 function sources(p,cam,w,h,res=12){
  const cells=new Map(),cs=Math.cos(cam.angle)*cam.s,sn=Math.sin(cam.angle)*cam.s;
  for(let i=0;i<p.length;i+=10){const m=p[i],dx=p[i+1]-cam.x,dy=p[i+2]-cam.y,x=w/2+dx*cs+dy*sn,y=h/2+dx*sn-dy*cs,s=p[i+6]*cam.s*.4;if(!(m>0)||![x,y,s].every(Number.isFinite))continue;
   const ix=clamp(Math.floor(x/w*res),-1,res),iy=clamp(Math.floor(y/h*res),-1,res),key=(ix+1)*(res+2)+iy+1;
   let a=cells.get(key);if(!a){a={m:0,x:0,y:0,var:0};cells.set(key,a)}const total=a.m+m,ox=x-a.x,oy=y-a.y,ratio=m/total;a.x+=ox*ratio;a.y+=oy*ratio;a.var+=m*s*s+m*a.m/total*(ox*ox+oy*oy);a.m=total
  }
  return [...cells.values()].map(a=>({m:a.m,x:a.x,y:a.y,soft2:Math.max(4,a.var/a.m)}))
 }
 function field(x,y,src,scale){let ax=0,ay=0;for(const q of src){const dx=q.x-x,dy=q.y-y,d2=dx*dx+dy*dy+q.soft2,k=q.m/(d2*Math.sqrt(d2));ax+=k*dx;ay+=k*dy}const k=SI*scale*scale;return [ax*k,ay*k]}
 function warp(x,y,src,scale,spacing,strength){if(strength<=0||!src.length)return [x,y];const [ax,ay]=field(x,y,src,scale),a=Math.hypot(ax,ay);if(!a||!Number.isFinite(a))return [x,y];const amount=spacing*.72*strength*a/(a+2);return [x+ax/a*amount,y+ay/a*amount]}
 function mesh(p,cam,w,h,strength=1,eco=false){
  const src=strength>0?sources(p,cam,w,h,eco?8:12):[],target=eco?72:54,raw=target/cam.s,base=10**Math.floor(Math.log10(raw)),spacing=[base,base*2,base*5,base*10].reduce((a,b)=>Math.abs(Math.log(b/raw))<Math.abs(Math.log(a/raw))?b:a)*cam.s;
  const c=Math.cos(cam.angle),s=Math.sin(cam.angle),phaseX=((w/2-cam.x*cam.s)%spacing+spacing)%spacing,phaseY=((h/2+cam.y*cam.s)%spacing+spacing)%spacing;
  const extent=Math.hypot(w,h),x0=w/2-extent,y0=h/2-extent,x1=w/2+extent,y1=h/2+extent,margin=spacing*2,step=spacing/(eco?3:5),lines=[];
  const rotated=Math.abs(cam.angle)>1e-10,l=rotated?x0:-margin,r=rotated?x1:w+margin,b=rotated?y0:-margin,t=rotated?y1:h+margin;
  const project=(x,y)=>{const dx=x-w/2,dy=y-h/2,xx=w/2+dx*c-dy*s,yy=h/2+dx*s+dy*c;return warp(xx,yy,src,cam.s,spacing,strength)};
  function line(fixed,vertical){const start=vertical?b:l,end=vertical?t:r,n=Math.ceil((end-start)/step),points=new Float32Array((n+1)*2);for(let i=0;i<=n;i++){const u=start+(end-start)*i/n,q=vertical?project(fixed,u):project(u,fixed);points[i*2]=q[0];points[i*2+1]=q[1]}lines.push(points)}
  for(let x=phaseX+Math.floor((l-phaseX)/spacing)*spacing;x<=r;x+=spacing)line(x,true);
  for(let y=phaseY+Math.floor((b-phaseY)/spacing)*spacing;y<=t;y+=spacing)line(y,false);
  return {lines,spacing,sourceCount:src.length}
 }
 return {sources,field,warp,mesh}
}
if(typeof module!=="undefined")module.exports=createGravityGrid(require("./physics.js"));
if(typeof window!=="undefined")window.AstraGravityGrid=createGravityGrid(window.AstraPhysics);
