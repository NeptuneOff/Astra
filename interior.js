"use strict";
function createInterior(P,M,Mat){
 const {AU,MS}=P, G=6.67430e-11, earthMass=5.9722e24,pi=Math.PI;
 // Third-order Birch-Murnaghan, with K'=4 (cold barotropic approximation).
 function pressure(k,rho){const d=Mat.data[k];if(!d||!Number.isFinite(rho)||rho<=0)throw Error("Matériau invalide");const x=Math.cbrt(rho/d.rho);return 1.5*d.K*(x**7-x**5)}
 function density(k,p){const d=Mat.data[k];if(!d||!Number.isFinite(p)||p<0)throw Error("Pression invalide");if(!p)return d.rho;let lo=d.rho,hi=d.rho*2;while(pressure(k,hi)<p&&hi<d.rho*1e5)hi*=2;for(let i=0;i<42;i++){let mid=(lo+hi)/2;if(pressure(k,mid)>p)hi=mid;else lo=mid}return (lo+hi)/2}
 function solve(b,{resolution=96,tolerance=1e-7}={}){
  const q=M.init(b),mass=b.m*MS;if(q.type!=="body"||q.composition.gas>1e-8||!Number.isFinite(mass)||mass<=0||mass>10*earthMass)return null;
  resolution=Math.max(24,Math.min(192,Math.trunc(resolution)||96));const keys=["iron","rock","water"],sum=keys.reduce((s,k)=>s+q.composition[k],0),shells=[];
  if(!(sum>0))return null;
  for(const k of keys){let fraction=q.composition[k]/sum;if(fraction<=0)continue;const n=Math.max(2,Math.round(resolution*fraction)),dm=mass*fraction/n;for(let i=0;i<n;i++)shells.push({kind:k,dm,rho:Mat.data[k].rho,p:0})}
  function integrate(){let r=0,innerMass=0;for(const s of shells){s.r0=r;s.m0=innerMass;s.r1=r=Math.cbrt(r**3+3*s.dm/(4*pi*s.rho));innerMass+=s.dm}
    let outerP=0;for(let i=shells.length-1;i>=0;i--){const s=shells[i],A=4*pi*s.rho/3,r0=s.r0,r1=s.r1;const term=r0>0?(s.m0-A*r0**3)*(r1-r0)/(r0*r1):0,dp=G*s.rho*(term+A*(r1*r1-r0*r0)/2);s.pOuter=outerP;s.pInner=outerP+Math.max(0,dp);s.p=.5*(s.pOuter+s.pInner);outerP=s.pInner}return r}
  let error=Infinity,r=0,iterations=0;for(;iterations<160;iterations++){r=integrate();error=0;for(const s of shells){const desired=density(s.kind,s.p);error=Math.max(error,Math.abs(desired-s.rho)/s.rho);s.rho=.65*s.rho+.35*desired}if(error<tolerance)break;if(!Number.isFinite(error))return null}
  r=integrate();if(error>tolerance*10||!Number.isFinite(r)||r<=0)return null;
  let I=0;for(const s of shells)I+=8*pi*s.rho/15*(s.r1**5-s.r0**5);
  return {radius:r/AU,centralPressure:shells[0].pInner,centralDensity:shells[0].rho,meanDensity:mass/(4*pi*r**3/3),inertiaFactor:I/(mass*r*r),iterations:iterations+1,error,profile:shells.map(s=>({kind:s.kind,inner:s.r0,outer:s.r1,density:s.rho,pressure:s.p,mass:s.dm}))}
 }
 return {pressure,density,solve}
}
if(typeof module!=="undefined")module.exports=createInterior(require("./physics.js"),require("./matter.js"),require("./materials.js"));
if(typeof window!=="undefined")window.AstraInterior=createInterior(window.AstraPhysics,window.AstraMatter,window.AstraMaterials);
