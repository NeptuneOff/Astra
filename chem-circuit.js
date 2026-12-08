"use strict";
// Quasi-static resistor network. Conductances are illustrative effective
// cell values, not calibrated bulk material conductivities. No capacitance,
// inductance, electrolysis, arcs or electromagnetic field propagation.
(function(){
const relative=Object.freeze({Cu:1,Ag:1.05,Au:.7,Al:.6,Fe:.17,Ni:.23,Zn:.28,Sn:.15,Pb:.08,Mg:.39,Ti:.04,W:.31,C:.001});
function conductance(c,C,s=C.state(c)){
 if(c.wall||!s.moles)return 0;
 let g=0,metal=0;for(const q of C.species){if(!c.n[q.i]||!Object.hasOwn(relative,q.id))continue;
  const p=C.fractions(q,s),densityFactor=Math.min(1,c.n[q.i]*q.molarMass/.001),thermal=1/(1+.003*Math.max(0,s.T-298.15));
  metal+=densityFactor;g+=relative[q.id]*densityFactor*thermal*(p.solid+.5*p.liquid)
 }
 // Effective percolation threshold. A trace of metal is not a wire.
 if(metal<.05)g=0;
 const water=c.n[C.index.H2O]*s.liquid,salt=c.n[C.index["NaCl(aq)"]];
 if(water>1e-10)g+=.02*Math.min(1,water/.01)*Math.min(1,salt/(water*.1));
 return Math.min(1.05,g)
}
function solve(lab,C){
 const n=lab.cells.length,w=lab.w,h=lab.h,g=new Float64Array(n),V=new Float64Array(n),power=new Float64Array(n),fixed=new Uint8Array(n),visited=new Uint8Array(n),adj=Array.from({length:n},()=>[]),edges=[];
 for(let i=0;i<n;i++){g[i]=conductance(lab.cells[i],C);if(g[i]>0&&Number.isFinite(lab.electrodes[i])){fixed[i]=1;V[i]=lab.electrodes[i]}}
 function link(i,j){if(g[i]<=0||g[j]<=0)return;const k=2*g[i]*g[j]/(g[i]+g[j]);adj[i].push([j,k]);adj[j].push([i,k]);edges.push([i,j,k])}
 for(let i=0;i<n;i++){if(i%w<w-1)link(i,i+1);if(i+w<n)link(i,i+w)}
 // Connected components with no terminal, or only one terminal voltage,
 // have zero current. Solve only components with distinct Dirichlet values.
 const active=[];
 for(let i=0;i<n;i++)if(g[i]>0&&!visited[i]){
  const queue=[i];visited[i]=1;let lo=Infinity,hi=-Infinity;
  for(let k=0;k<queue.length;k++){const a=queue[k];if(fixed[a]){lo=Math.min(lo,V[a]);hi=Math.max(hi,V[a])}for(const [b] of adj[a])if(!visited[b]){visited[b]=1;queue.push(b)}}
  if(lo===Infinity||lo===hi){for(const a of queue)V[a]=lo===Infinity?0:lo;continue}
  for(const a of queue)if(!fixed[a]){V[a]=(lo+hi)/2;active.push(a)}
 }
 // Jacobi-preconditioned CG on symmetric positive definite Dirichlet
 // Laplacian. Reject nonconvergent solves before applying any heat.
 const r=new Float64Array(n),z=new Float64Array(n),p=new Float64Array(n),Ap=new Float64Array(n),diag=new Float64Array(n);
 let rz=0,bnorm=0;
 for(const i of active){let d=0,res=0,b=0;for(const [j,k] of adj[i]){d+=k;res+=k*(V[j]-V[i]);if(fixed[j])b+=k*V[j]}diag[i]=d;r[i]=res;z[i]=p[i]=res/d;rz+=res*z[i];bnorm+=b*b}
 const tol=1e-10*Math.max(1,Math.sqrt(bnorm));let iterations=0,residual=Math.sqrt(active.reduce((s,i)=>s+r[i]*r[i],0));
 while(residual>tol&&iterations<Math.min(12000,active.length*4+32)){
  let den=0;for(const i of active){let a=diag[i]*p[i];for(const [j,k] of adj[i])if(!fixed[j])a-=k*p[j];Ap[i]=a;den+=p[i]*a}
  if(!(den>0&&Number.isFinite(den)))break;
  const alpha=rz/den;let next=0,rr=0;for(const i of active){V[i]+=alpha*p[i];r[i]-=alpha*Ap[i];z[i]=r[i]/diag[i];next+=r[i]*z[i];rr+=r[i]*r[i]}
  residual=Math.sqrt(rr);iterations++;if(residual<=tol)break;
  const beta=next/rz;for(const i of active)p[i]=z[i]+beta*p[i];rz=next
 }
 let sourcePower=0,dissipation=0,maxResidual=0;const net=new Float64Array(n);
 for(const [i,j,k] of edges){const dv=V[i]-V[j],I=k*dv,P=I*dv;net[i]+=I;net[j]-=I;power[i]+=P*.5;power[j]+=P*.5;dissipation+=P}
 for(let i=0;i<n;i++){if(fixed[i])sourcePower+=V[i]*net[i];else maxResidual=Math.max(maxResidual,Math.abs(net[i]))}
 const valid=Number.isFinite(dissipation)&&Number.isFinite(sourcePower)&&residual<=tol&&maxResidual<=tol*2&&Math.abs(sourcePower-dissipation)<=1e-8*Math.max(1,dissipation);
 return {V,g,power,net,sourcePower,dissipation,iterations,residual:maxResidual,valid}
}
const api={conductance,solve};if(typeof module!=="undefined")module.exports=api;if(typeof window!=="undefined")window.AstraCircuit=api;
})();
