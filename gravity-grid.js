"use strict";
function createGravityGrid(P){
 const SI=P.G*P.AU/(P.DAY*P.DAY),clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
 // Project all material, including diffuse ejecta, into bounded mass cells.
 // Cell centres of mass and RMS radii soften the visual field approximation.
 function sources(p,cam,w,h,res=12,smooth=false){
  const side=res+2,mass=new Float64Array(side*side),cx=new Float64Array(side*side),cy=new Float64Array(side*side),variance=new Float64Array(side*side),cs=Math.cos(cam.angle)*cam.s,sn=Math.sin(cam.angle)*cam.s;
  function deposit(ix,iy,m,x,y,s2){if(!(m>0))return;const key=(clamp(ix,-1,res)+1)*side+clamp(iy,-1,res)+1,old=mass[key],total=old+m,ox=x-cx[key],oy=y-cy[key],ratio=m/total;cx[key]+=ox*ratio;cy[key]+=oy*ratio;variance[key]+=m*s2+m*old/total*(ox*ox+oy*oy);mass[key]=total}
  for(let i=0;i<p.length;i+=10){const m=p[i],dx=p[i+1]-cam.x,dy=p[i+2]-cam.y,x=w/2+dx*cs+dy*sn,y=h/2+dx*sn-dy*cs,s=p[i+6]*cam.s*.4;if(!(m>0)||!Number.isFinite(x)||!Number.isFinite(y)||!Number.isFinite(s))continue;
   if(smooth){const u=clamp(x/w*res-.5,-1,res),v=clamp(y/h*res-.5,-1,res),ix=Math.floor(u),iy=Math.floor(v),fx=u-ix,fy=v-iy,s2=s*s;deposit(ix,iy,m*(1-fx)*(1-fy),x,y,s2);deposit(ix+1,iy,m*fx*(1-fy),x,y,s2);deposit(ix,iy+1,m*(1-fx)*fy,x,y,s2);deposit(ix+1,iy+1,m*fx*fy,x,y,s2)}else deposit(Math.floor(x/w*res),Math.floor(y/h*res),m,x,y,s*s)
  }
  const out=[];for(let i=0;i<mass.length;i++)if(mass[i]>0)out.push({m:mass[i],x:cx[i],y:cy[i],soft2:Math.max(4,variance[i]/mass[i])});return out
 }
 function field(x,y,src,scale){let ax=0,ay=0;for(const q of src){const dx=q.x-x,dy=q.y-y,d2=dx*dx+dy*dy+q.soft2,k=q.m/(d2*Math.sqrt(d2));ax+=k*dx;ay+=k*dy}const k=SI*scale*scale;return [ax*k,ay*k]}
 // Order-independent, compact, C1 deformation field at two spatial scales.
 // Each scale has a Lipschitz bound: the active sources all overlap each
 // other's supports, so their mass-normalized coefficients sum to <= level.
 // The radial kernel d*(1-r²/R²)^2 has derivative norm <= 1.
 // Consequently the combined displacement has norm < 1 and cannot fold.
 function prepareWarp(src,scale,spacing,strength){
  const k=SI*scale*scale,level=.36*clamp(strength,0,2),out=[];
  for(const [size,weight] of [[3.5,.72],[7,.28]]){
   const cells=src.map(q=>({...q,R:Math.max(spacing*size,Math.min(spacing*size*2,Math.sqrt(q.soft2)*3))}));
   for(const q of cells){let local=0;for(const b of cells){const d=Math.hypot(q.x-b.x,q.y-b.y)/(q.R+b.R);if(d>=1.5)continue;const t=clamp((d-1)*2,0,1),blend=1-t*t*(3-2*t);local+=b.m*blend}
    const acceleration=k*local/(q.R*q.R*.25),response=acceleration/(acceleration+.025),alpha=level*weight*response*q.m/Math.max(local,q.m,1e-100);
    if(alpha>1e-9)out.push({x:q.x,y:q.y,invR2:1/(q.R*q.R),alpha})
   }
  }
  return out
 }
 function warp(x,y,src,scale,spacing,strength,prepared=null){if(strength<=0||!src.length)return [x,y];const q=prepared||prepareWarp(src,scale,spacing,strength);let dx=0,dy=0;
  for(const a of q){const u=a.x-x,v=a.y-y,t=1-(u*u+v*v)*a.invR2;if(t<=0)continue;const f=a.alpha*t*t;dx+=u*f;dy+=v*f}
  return [x+dx,y+dy]
 }
 // Bin compact-support sources into screen tiles in original summation order.
 // Expand bounds by one tile to avoid excluding a source at a floating-point boundary.
 function indexWarp(prepared,spacing){
  const step=Math.max(1,spacing*3.5),bins=new Map();
  for(const a of prepared){const R=Math.sqrt(1/a.invR2),x0=Math.floor((a.x-R)/step)-1,x1=Math.floor((a.x+R)/step)+1,y0=Math.floor((a.y-R)/step)-1,y1=Math.floor((a.y+R)/step)+1;
   if(![x0,x1,y0,y1].every(Number.isSafeInteger)||x1-x0>32||y1-y0>32)return null;
   for(let x=x0;x<=x1;x++){let col=bins.get(x);if(!col)bins.set(x,col=new Map());for(let y=y0;y<=y1;y++){let q=col.get(y);if(!q)col.set(y,q=[]);q.push(a)}}
  }
  return {step,bins};
 }
 function mesh(p,cam,w,h,strength=1,eco=false,worldSpacing=0,indexed=true){
  const src=strength>0?sources(p,cam,w,h,eco?8:12,true):[],target=eco?72:54,raw=target/cam.s,base=10**Math.floor(Math.log10(raw)),spacing=(worldSpacing>0?worldSpacing:[base,base*2,base*5,base*10].reduce((a,b)=>Math.abs(Math.log(b/raw))<Math.abs(Math.log(a/raw))?b:a))*cam.s;
  const c=Math.cos(cam.angle),s=Math.sin(cam.angle),phaseX=((w/2-cam.x*cam.s)%spacing+spacing)%spacing,phaseY=((h/2+cam.y*cam.s)%spacing+spacing)%spacing;
  const prepared=prepareWarp(src,cam.s,spacing,strength),index=indexed&&prepared.length>8?indexWarp(prepared,spacing):null,empty=[],margin=spacing*2,step=spacing/(eco?4:8),lines=[];
  const hw=(Math.abs(c)*w+Math.abs(s)*h)/2+margin,hh=(Math.abs(s)*w+Math.abs(c)*h)/2+margin,l=w/2-hw,r=w/2+hw,b=h/2-hh,t=h/2+hh;
  const project=(x,y)=>{const dx=x-w/2,dy=y-h/2,xx=w/2+dx*c-dy*s,yy=h/2+dx*s+dy*c;return warp(xx,yy,src,cam.s,spacing,strength,index?(index.bins.get(Math.floor(xx/index.step))?.get(Math.floor(yy/index.step))||empty):prepared)};
  // Integer lattice indices: both axes share exactly the same deformed intersection.
  const sub=eco?4:8,minX=Math.floor((l-phaseX)/spacing)*sub,maxX=Math.ceil((r-phaseX)/step),minY=Math.floor((b-phaseY)/spacing)*sub,maxY=Math.ceil((t-phaseY)/step),nx=maxX-minX+1,ny=maxY-minY+1,vertices=new Float32Array(nx*ny*2),seen=new Uint8Array(nx*ny);
  let evaluations=0;function vertex(i,j){const k=(i-minX)*ny+j-minY;if(!seen[k]){const q=project(phaseX+i*step,phaseY+j*step);vertices[2*k]=q[0];vertices[2*k+1]=q[1];seen[k]=1;evaluations++}return k*2}
  function line(fixed,vertical){const start=vertical?minY:minX,end=vertical?maxY:maxX,points=new Float32Array((end-start+1)*2);for(let i=start;i<=end;i++){const k=vertical?vertex(fixed,i):vertex(i,fixed),j=(i-start)*2;points[j]=vertices[k];points[j+1]=vertices[k+1]}lines.push(points)}
  for(let i=minX;i<=maxX;i+=sub)line(i,true);
  for(let j=minY;j<=maxY;j+=sub)line(j,false);
  const originX=Math.round((phaseX-w/2+cam.x*cam.s)/spacing)*sub,originY=Math.round((phaseY-h/2-cam.y*cam.s)/spacing)*sub;
  return {lines,spacing,sourceCount:src.length,evaluations,verticalCount:Math.floor((maxX-minX)/sub)+1,lattice:{x:minX+originX,y:minY+originY,nx,ny,sub}}
 }
 return {sources,field,warp,mesh}
}
if(typeof module!=="undefined")module.exports=createGravityGrid(require("./physics.js"));
if(typeof window!=="undefined")window.AstraGravityGrid=createGravityGrid(window.AstraPhysics);
