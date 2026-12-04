"use strict";
function createSurface(P){
const {AU,MS}=P,W=48,H=24,SIGMA=5.670374419e-8;
function rng(seed){let s=seed>>>0;return ()=>{s=(s*1664525+1013904223)>>>0;return s/4294967296}}
function areaWeights(){let a=[];for(let y=0;y<H;y++){let v=(Math.sin(Math.PI/2-y*Math.PI/H)-Math.sin(Math.PI/2-(y+1)*Math.PI/H))/(2*W);for(let x=0;x<W;x++)a.push(v)}return a}
const weights=areaWeights();
function generate(seed=1,temp=288,relief=3500){let random=rng(seed),ph=Array.from({length:6},()=>random()*Math.PI*2),height=[],temperature=[];for(let y=0;y<H;y++){const lat=Math.PI/2-(y+.5)*Math.PI/H;for(let x=0;x<W;x++){let lon=(x+.5)*2*Math.PI/W,xx=Math.cos(lat)*Math.cos(lon),yy=Math.cos(lat)*Math.sin(lon),zz=Math.sin(lat),v=Math.sin(3*xx+2*yy+ph[0])+.55*Math.sin(7*yy+4*zz+ph[1])+.35*Math.cos(9*xx-6*zz+ph[2])+.15*Math.sin(19*xx+11*yy+ph[3]);height.push(v*relief);temperature.push(temp)}}return {w:W,h:H,height,temperature,obliquity:23.44,waterVolume:0,seed}}
function ensure(b,seed=1){if(b.surface)return b.surface;let m=b.matter?.composition?.water||0,s=generate(seed,b.climate?.temp||200);s.waterVolume=m*b.m*MS/1000;return b.surface=s}
function seaLevel(s,radiusM){const vol=Math.max(0,s.waterVolume),area=4*Math.PI*radiusM*radiusM;let lo=Math.min(...s.height),hi=Math.max(...s.height)+vol/area;if(!vol)return lo;for(let k=0;k<48;k++){let mid=(lo+hi)/2,sum=0;for(let i=0;i<weights.length;i++)sum+=Math.max(0,mid-s.height[i])*weights[i]*area;if(sum>vol)hi=mid;else lo=mid}return (lo+hi)/2}
function volume(s,level,radiusM){let sum=0;for(let i=0;i<weights.length;i++)sum+=Math.max(0,level-s.height[i])*weights[i]*4*Math.PI*radiusM**2;return sum}
function dailyFlux(lat,dec,flux){let a=-Math.tan(lat)*Math.tan(dec),h=a<=-1?Math.PI:a>=1?0:Math.acos(a);return Math.max(0,flux/Math.PI*(h*Math.sin(lat)*Math.sin(dec)+Math.cos(lat)*Math.cos(dec)*Math.sin(h)))}
function evolve(s,flux,albedo,emissivity,days,phase=0){let dec=s.obliquity*Math.PI/180*Math.sin(phase),alpha=1-Math.exp(-Math.max(0,days)/40),old=s.temperature.slice();for(let y=0;y<H;y++){let lat=Math.PI/2-(y+.5)*Math.PI/H,t=Math.pow(Math.max(0,(1-albedo)*dailyFlux(lat,dec,flux)/(Math.max(1e-6,emissivity)*SIGMA)+2.725**4),.25);for(let x=0;x<W;x++){let i=y*W+x,n=old[Math.max(0,y-1)*W+x],south=old[Math.min(H-1,y+1)*W+x],west=old[y*W+(x+W-1)%W],east=old[y*W+(x+1)%W],mix=.18*(n+south+west+east)/4+.82*t;s.temperature[i]+=alpha*(mix-s.temperature[i])}}}
function brush(s,x,y,mode,value,radius=1){for(let dy=-radius;dy<=radius;dy++)for(let dx=-radius;dx<=radius;dx++){if(dx*dx+dy*dy>radius*radius)continue;const yy=y+dy;if(yy<0||yy>=H)continue;const i=yy*W+(x+dx+W)%W;if(mode==="height")s.height[i]+=value;else s.temperature[i]=Math.max(0,s.temperature[i]+value)}}
function metrics(s,level){let wet=0,ice=0,avg=0;for(let i=0;i<weights.length;i++){if(s.height[i]<level){wet+=weights[i];if(s.temperature[i]<273.15)ice+=weights[i]}avg+=weights[i]*s.temperature[i]}return {wet,ice,avg}}
return {W,H,weights,generate,ensure,seaLevel,volume,dailyFlux,evolve,brush,metrics}
}
if(typeof module!=="undefined")module.exports=createSurface(require("./physics.js"));
if(typeof window!=="undefined")window.AstraSurface=createSurface(window.AstraPhysics);
