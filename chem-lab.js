"use strict";
// Local closed-cell chemistry model. SI: mol, J, K. Reference enthalpies
// rounded from OpenStax Chemistry 2e Appendix G; constant approximate cp.
// Transport and kinetics are illustrative, not calibrated experiments.
(function(){
const T0=298.15,TM=273.15,TB=373.15,LF=6010,LV=40650;
const atoms=Object.freeze({H:1.008,C:12.011,N:14.007,O:15.999,Na:22.989769,Mg:24.305,Si:28.085,S:32.06,Cl:35.45,Ca:40.078,Fe:55.845,Ni:58.6934});
const entries=[
 ["Fe","Fer",{Fe:1},0,25.1,"solid","#d39b68"],["Ni","Nickel",{Ni:1},0,26.1,"solid","#b0b9c9"],["S","Soufre",{S:1},0,22.7,"solid","#e1cc64"],
 ["C","Carbone",{C:1},0,8.5,"solid","#68738b"],["O2","Oxygène",{O:2},0,29.4,"gas","#a6cfff"],["N2","Azote",{N:2},0,29.1,"gas","#7f90ca"],
 ["H2O","Eau",{H:2,O:1},-285830,75.3,"water","#64c9ee"],["CO2","Dioxyde de carbone",{C:1,O:2},-393510,37.1,"gas","#a7adbd"],
 ["FeS","Sulfure de fer",{Fe:1,S:1},-100000,50.5,"solid","#b3854e"],["NiS","Sulfure de nickel",{Ni:1,S:1},-87864,47.2,"solid","#9caa78"],
 ["Fe2O3","Oxyde de fer",{Fe:2,O:3},-824200,103.9,"solid","#c46b50"],["SiO2","Silice",{Si:1,O:2},-910900,44.6,"solid","#dfcbb1"],
 ["CaCO3","Calcite",{Ca:1,C:1,O:3},-1206900,81.9,"solid","#e3e3d6"],["CaO","Oxyde de calcium",{Ca:1,O:1},-635100,42,"solid","#cfd6a8"],
 ["NaCl","Sel",{Na:1,Cl:1},-411200,50.5,"solid","#f1eee8"],["MgO","Oxyde de magnésium",{Mg:1,O:1},-601600,37.1,"solid","#a6c5a6"]];
const species=Object.freeze(entries.map(([id,name,formula,hf,cp,phase,color],i)=>Object.freeze({id,name,formula:Object.freeze(formula),hf,cp,phase,color,i,molarMass:Object.entries(formula).reduce((s,[e,n])=>s+atoms[e]*n,0)/1000,base:hf-cp*T0-(phase==="water"?LF:0)})));
const index=Object.freeze(Object.fromEntries(species.map(q=>[q.id,q.i]))),N=species.length,WATER=index.H2O;
function idx(id){if(!Object.hasOwn(index,id))throw Error("Espèce inconnue : "+id);return index[id]}
function rule(id,name,reactants,products,rate,gate){
 const r=Object.entries(reactants).map(([k,v])=>[idx(k),v]),p=Object.entries(products).map(([k,v])=>[idx(k),v]),balance={};
 for(const [a,sign] of [[r,-1],[p,1]])for(const [i,n] of a){if(!Number.isSafeInteger(n)||n<=0)throw Error("Invalid stoichiometry");for(const [el,k] of Object.entries(species[i].formula))balance[el]=(balance[el]||0)+sign*n*k}
 if(Object.values(balance).some(v=>v!==0))throw Error("Unbalanced reaction: "+id);
 const deltaH=p.reduce((s,[i,n])=>s+n*species[i].hf,0)-r.reduce((s,[i,n])=>s+n*species[i].hf,0);
 return Object.freeze({id,name,reactants:Object.freeze(r.map(Object.freeze)),products:Object.freeze(p.map(Object.freeze)),rate,gate,deltaH})
}
const reactions=Object.freeze([
 rule("fes","Formation de FeS",{Fe:1,S:1},{FeS:1},.4,T=>T>500),
 rule("nis","Formation de NiS",{Ni:1,S:1},{NiS:1},.35,T=>T>500),
 rule("rust","Oxydation du fer",{Fe:4,O2:3},{Fe2O3:2},.025,T=>T>250),
 rule("carbonation","Carbonatation",{CaO:1,CO2:1},{CaCO3:1},.25,T=>T<700),
 rule("calcite","Décomposition de la calcite",{CaCO3:1},{CaO:1,CO2:1},.25,T=>T>1100)]);
// Nominal condensed densities, kg/m³; approximate room-temperature values.
// Cell volume is a numerical packing capacity, not a pressure equation.
const density=Object.freeze({Fe:7874,Ni:8908,S:2070,C:2260,H2O:1000,FeS:4610,NiS:5500,Fe2O3:5250,SiO2:2650,CaCO3:2710,CaO:3340,NaCl:2160,MgO:3580});
const CELL_VOLUME=2e-6,CELL_HEIGHT=.01,G=9.81;
const bulkVolume=species.map(q=>q.phase==="solid"?q.molarMass/density[q.id]/.6:0);
function cell(){return {n:new Float64Array(N),H:0,wall:false}}
function volume(c,s=state(c)){if(c.wall)return CELL_VOLUME;let v=0;for(let i=0;i<N;i++)v+=c.n[i]*bulkVolume[i];return v+c.n[WATER]*species[WATER].molarMass*(s.ice/917+s.liquid/1000)}
const R=8.314462618;
// Accessible gas volume with a numerical 2% minimum pore fraction.
// This is an ideal-gas diagnostic, not a dense-matter EOS.
function gasState(c,s=state(c)){
 if(c.wall)return {n:0,V:0,P:0,T:0};let n=0;
 for(let i=0;i<N;i++)if(species[i].phase==="gas")n+=c.n[i];
 n+=c.n[WATER]*s.vapor;
 const V=Math.max(.02*CELL_VOLUME,CELL_VOLUME-volume(c,s));
 return {n,V,P:n*R*s.T/V,T:s.T}
}
function gasMoles(c,s,i){return species[i].phase==="gas"?c.n[i]:i===WATER?c.n[i]*s.vapor:0}
function mass(c){let m=0;for(let i=0;i<N;i++)m+=c.n[i]*species[i].molarMass;return m}
function totals(c){let base=0,C=0,moles=0;for(let i=0;i<N;i++){const n=c.n[i];base+=n*species[i].base;C+=n*species[i].cp;moles+=n}return {base,C,moles}}
function molarH(q,T,ice=0,vapor=0){return q.base+q.cp*T+(q.phase==="water"?LF*(1-ice)+LV*vapor:0)}
function state(c){
 const {base,C,moles}=totals(c),w=c.n[WATER];if(!moles)return {T:0,C:0,moles:0,ice:0,liquid:0,vapor:0};
 const e=c.H-base,tol=1e-10*Math.max(1,Math.abs(c.H),Math.abs(base));if(e<-tol)throw Error("Énergie sous le minimum du modèle");
 const h=Math.max(0,e);if(!w)return {T:h/C,C,moles,ice:0,liquid:0,vapor:0};
 const a=C*TM,b=a+w*LF,d=C*TB+w*LF,e2=d+w*LV;
 if(h<a)return {T:h/C,C,moles,ice:1,liquid:0,vapor:0};
 if(h<b){const f=(h-a)/(w*LF);return {T:TM,C,moles,ice:1-f,liquid:f,vapor:0}}
 if(h<d)return {T:(h-w*LF)/C,C,moles,ice:0,liquid:1,vapor:0};
 if(h<e2){const f=(h-d)/(w*LV);return {T:TB,C,moles,ice:0,liquid:1-f,vapor:f}}
 return {T:(h-w*(LF+LV))/C,C,moles,ice:0,liquid:0,vapor:1}
}
function transfer(a,b,i,n,s,dy=0,liquidOnly=false,vaporOnly=false){
 if(!(n>0)||a.wall||b.wall)return 0;const q=species[i],mobile=.08*s.liquid+s.vapor;
 // Mobile water carries its own phase enthalpy; no ice is transported.
 const vapor=q.phase==="water"?(vaporOnly?1:liquidOnly?0:s.vapor/Math.max(1e-100,mobile)):0;
 const h=molarH(q,s.T,0,vapor),work=q.molarMass*G*CELL_HEIGHT*dy;
 // Upward diffusion spends gravitational potential energy. Refuse an
 // uphill flux if the parcel cannot supply it above the energy floor.
 if(h-q.base+work<0)return 0;
 n=Math.min(n,a.n[i]);const H=n*h;a.n[i]-=n;b.n[i]+=n;a.H-=H;b.H+=H+n*work;return n
}
class Lab{
 constructor(w=96,h=64){if(!Number.isInteger(w)||!Number.isInteger(h)||w<2||h<2||w*h>16384)throw Error("Grille invalide");this.w=w;this.h=h;this.cells=Array.from({length:w*h},cell);this.time=0;this.events=new Float64Array(reactions.length);this.externalH=0;this.externalAtoms=Object.fromEntries(Object.keys(atoms).map(e=>[e,0]));this.externalMass=0;this.externalPotential=0;this.gravity=false;this.pressureFlow=false;this.ticks=0}
 at(x,y){if(!Number.isInteger(x)||!Number.isInteger(y)||x<0||y<0||x>=this.w||y>=this.h)throw Error("Cellule hors grille");return this.cells[y*this.w+x]}
 potential(){if(!this.gravity)return 0;let U=0;for(let i=0;i<this.cells.length;i++)U+=mass(this.cells[i])*G*CELL_HEIGHT*(this.h-1-Math.floor(i/this.w));return U}
 setGravity(enabled){const before=this.potential();this.gravity=!!enabled;this.externalPotential+=this.potential()-before;return this}
 setPressureFlow(enabled){this.pressureFlow=!!enabled;return this}
 wall(x,y,enabled=true){const c=this.at(x,y);if(enabled&&c.n.some(n=>n>0))return false;c.wall=!!enabled;return true}
 add(x,y,id,n,T=T0){const c=this.at(x,y),i=idx(id),q=species[i];if(!Number.isFinite(n)||n<0||n>100||!Number.isFinite(T)||T<0||T>10000)throw Error("Apport invalide");if(c.wall)throw Error("Cellule occupée par une paroi");const H=n*molarH(q,T,Number(T<TM),Number(T>=TB));c.n[i]+=n;c.H+=H;this.externalH+=H;this.externalMass+=n*q.molarMass;if(this.gravity)this.externalPotential+=n*q.molarMass*G*CELL_HEIGHT*(this.h-1-y);for(const [e,k] of Object.entries(q.formula))this.externalAtoms[e]+=k*n;return this}
 heat(x,y,J){const c=this.at(x,y),{base,moles}=totals(c);if(!Number.isFinite(J)||Math.abs(J)>1e8)throw Error("Chauffage invalide");if(!moles)return 0;const actual=Math.max(J,base-c.H);c.H+=actual;this.externalH+=actual;return actual}
 erase(x,y){const c=this.at(x,y);if(this.gravity)this.externalPotential-=mass(c)*G*CELL_HEIGHT*(this.h-1-y);c.wall=false;for(let i=0;i<N;i++){const q=species[i],n=c.n[i];this.externalMass-=n*q.molarMass;for(const [e,k] of Object.entries(q.formula))this.externalAtoms[e]-=n*k}this.externalH-=c.H;c.n.fill(0);c.H=0}
 gasExchange(a,b,dt,dy){
  const A=state(a),B=state(b),ga=gasState(a,A),gb=gasState(b,B),work=this.gravity?dy:0;
  if(ga.n||gb.n){
   // Pressure equalization in the isothermal linearization, limited to a
   // fraction of donor gas. No inertial acoustic or pdV solver.
   const slope=R*(A.T/ga.V+B.T/gb.V);
   if(slope>0&&ga.P!==gb.P){
    const fromA=ga.P>gb.P,u=fromA?a:b,v=fromA?b:a,s=fromA?A:B,g=fromA?ga:gb,d=fromA?work:-work;
    const extent=Math.min(.12*g.n,Math.abs(ga.P-gb.P)/slope*Math.min(.2,2*dt));
    if(g.n>0)for(let i=0;i<N;i++)transfer(u,v,i,extent*gasMoles(u,s,i)/g.n,s,d,false,i===WATER)
   }
   // Diffusive species mixing in accessible volumes. Re-evaluate the phase
   // fractions after bulk flow; liquid and ice do not ride with gas.
   const s=state(a),t=state(b),u=gasState(a,s),v=gasState(b,t);
   for(let i=0;i<N;i++){
    const an=gasMoles(a,s,i),bn=gasMoles(b,t,i),flux=(an/u.V-bn/v.V)/(1/u.V+1/v.V)*Math.min(.1,.6*dt);
    if(flux>0)transfer(a,b,i,Math.min(an,flux),s,work,false,i===WATER);
    else if(flux<0)transfer(b,a,i,Math.min(bn,-flux),t,-work,false,i===WATER)
   }
  }
  // Liquid-only diffusion is still available in the no-gravity mode.
  if(!this.gravity){const s=state(a),t=state(b),n=a.n[WATER]*s.liquid,m=b.n[WATER]*t.liquid,flux=(n-m)*Math.min(.01,.064*dt);
   if(flux>0)transfer(a,b,WATER,flux,s,0,true);else if(flux<0)transfer(b,a,WATER,-flux,t,0,true)}
 }
 exchange(a,b,dt,dy=0){
  if(a.wall||b.wall)return;const A=state(a),B=state(b);if(!A.moles&&!B.moles)return;
  if(this.pressureFlow)this.gasExchange(a,b,dt,dy);
  else for(let i=0;i<N;i++){const q=species[i],ma=q.phase==="gas"?1:q.phase==="water"?.08*A.liquid+A.vapor:0,mb=q.phase==="gas"?1:q.phase==="water"?.08*B.liquid+B.vapor:0;const flux=(a.n[i]*ma-b.n[i]*mb)*Math.min(.1,.8*dt);if(flux>0)transfer(a,b,i,flux,A,this.gravity?dy:0);else if(flux<0)transfer(b,a,i,-flux,B,this.gravity?-dy:0)}
  const s=state(a),t=state(b);if(s.C&&t.C){const J=(s.T-t.T)*Math.min(s.C,t.C)*Math.min(.1,.4*dt);a.H-=J;b.H+=J}
 }
 // Conservative condensed-phase settling. A finite-volume cellular
 // approximation, not momentum/Navier-Stokes or calibrated granular flow.
 settle(dt){
  const f=Math.min(.8,dt*12),w=this.w,h=this.h,reverse=this.ticks%2===1;
  for(let y=h-2;y>=0;y--)for(let j=0;j<w;j++){
   const x=reverse?w-1-j:j,a=this.cells[y*w+x];if(a.wall)continue;
   const s=state(a);if(!s.moles)continue;
   const powders=bulkVolume.reduce((v,b,i)=>v+b*a.n[i],0);
   if(powders>1e-15){
    // Down, then alternating diagonals; a wall cannot be crossed.
    for(const dx of [0,reverse?1:-1,reverse?-1:1]){
     if(x+dx<0||x+dx>=w||(dx&&this.cells[y*w+x+dx].wall))continue;
     const b=this.cells[(y+1)*w+x+dx];if(b.wall)continue;
     const fraction=Math.min(f,Math.max(0,CELL_VOLUME-volume(b))/powders);
     if(fraction<=1e-12)continue;
     for(let i=0;i<N;i++)if(bulkVolume[i])transfer(a,b,i,a.n[i]*fraction,s,1);break
    }
   }
   const t=state(a),liquid=a.n[WATER]*t.liquid;
   if(liquid>1e-14){
    const b=this.cells[(y+1)*w+x],molVolume=species[WATER].molarMass/1000;
    if(!b.wall)transfer(a,b,WATER,Math.min(liquid*f,Math.max(0,CELL_VOLUME-volume(b))/molVolume),t,1,true)
   }
  }
  // Horizontal relaxation only for liquid; alternating sweep removes a
  // persistent left/right bias. No upward artificial liquid lifting.
  for(let y=h-1;y>=0;y--)for(let j=0;j<w-1;j++){
   const x=reverse?w-2-j:j,a=this.cells[y*w+x],b=this.cells[y*w+x+1];if(a.wall||b.wall)continue;
   const A=state(a),B=state(b),vA=volume(a,A),vB=volume(b,B),mv=species[WATER].molarMass/1000;
   if(vA>vB)transfer(a,b,WATER,Math.min(a.n[WATER]*A.liquid*f,(vA-vB)*.5*f/mv,Math.max(0,CELL_VOLUME-vB)/mv),A,0,true);
   else if(vB>vA)transfer(b,a,WATER,Math.min(b.n[WATER]*B.liquid*f,(vB-vA)*.5*f/mv,Math.max(0,CELL_VOLUME-vA)/mv),B,0,true)
  }
 }
 react(c,dt){
  if(!c.n.some(n=>n>0))return;
  for(let ri=0;ri<reactions.length;ri++){const r=reactions[ri],s=state(c);if(!r.gate(s.T))continue;let limit=Infinity,changeBase=0;
   for(const [i,n] of r.reactants){limit=Math.min(limit,c.n[i]/n);changeBase-=n*species[i].base}
   if(!(limit>0))continue;for(const [i,n] of r.products)changeBase+=n*species[i].base;
   let extent=limit*(-Math.expm1(-r.rate*dt));if(changeBase>0)extent=Math.min(extent,Math.max(0,(c.H-totals(c).base)/changeBase)*.999999);
   if(!(extent>1e-15))continue;
   for(const [i,n] of r.reactants)c.n[i]-=n*extent;for(const [i,n] of r.products)c.n[i]+=n*extent;
   this.events[ri]+=extent;state(c);
  }
 }
 step(dt=.05){if(!Number.isFinite(dt)||dt<=0||dt>.1)throw Error("Pas local : 0 < dt ≤ 0,1 s");for(let y=0;y<this.h;y++)for(let x=0;x<this.w;x++){const i=y*this.w+x,a=this.cells[i];if(x+1<this.w)this.exchange(a,this.cells[i+1],dt);if(y+1<this.h)this.exchange(a,this.cells[i+this.w],dt,1)}if(this.gravity)this.settle(dt);for(const c of this.cells)this.react(c,dt);this.time+=dt;this.ticks++;return this}
 inventory(){let H=0,mass=0;const elements=Object.fromEntries(Object.keys(atoms).map(e=>[e,0])),moles=new Float64Array(N);for(const c of this.cells){H+=c.H;for(let i=0;i<N;i++)moles[i]+=c.n[i]}for(let i=0;i<N;i++){const q=species[i],n=moles[i];mass+=n*q.molarMass;for(const [e,k] of Object.entries(q.formula))elements[e]+=k*n}const potential=this.potential();return {H,potential,totalEnergy:H+potential,mass,elements,moles:Array.from(moles),energyResidual:H+potential-this.externalH-this.externalPotential,massResidual:mass-this.externalMass,atomResidual:Math.max(...Object.keys(elements).map(e=>Math.abs(elements[e]-this.externalAtoms[e])))}}
}
const api={Lab,species,index,atoms,reactions,state,volume,mass,gasState,R,CELL_VOLUME,CELL_HEIGHT,G,T0,TM,TB,LF,LV};
if(typeof module!=="undefined")module.exports=api;if(typeof window!=="undefined")window.AstraChemistry=api;
})();
