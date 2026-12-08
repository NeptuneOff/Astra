"use strict";
// Local closed-cell chemistry model. SI: mol, J, K. Reference enthalpies
// rounded from OpenStax Chemistry 2e Appendix G; constant approximate cp.
// Transport and kinetics are illustrative, not calibrated experiments.
(function(){
const T0=298.15,TM=273.15,TB=373.15,LF=6010,LV=40650;
const atoms=Object.freeze({H:1.008,C:12.011,N:14.007,O:15.999,Na:22.989769,Mg:24.305,Si:28.085,S:32.06,Cl:35.45,Ca:40.078,Fe:55.845,Ni:58.6934,Al:26.981538,Cu:63.546,Zn:65.38,Sn:118.71,Pb:207.2,Ag:107.8682,Au:196.96657,Ti:47.867,W:183.84,He:4.002602,Ar:39.948,Ne:20.1797,B:10.81,Cr:51.9961,Mn:54.938044,Co:58.933194,Mo:95.95,Pd:106.42,Pt:195.084,Kr:83.798,Xe:131.293});
const entries=[
 ["Fe","Fer",{Fe:1},0,25.1,"solid","#d39b68"],["Ni","Nickel",{Ni:1},0,26.1,"solid","#b0b9c9"],["S","Soufre",{S:1},0,22.7,"solid","#e1cc64"],
 ["C","Carbone",{C:1},0,8.5,"solid","#68738b"],["O2","Oxygène",{O:2},0,29.4,"gas","#a6cfff"],["N2","Azote",{N:2},0,29.1,"gas","#7f90ca"],
 ["H2O","Eau",{H:2,O:1},-285830,75.3,"water","#64c9ee"],["CO2","Dioxyde de carbone",{C:1,O:2},-393510,37.1,"gas","#a7adbd"],
 ["FeS","Sulfure de fer",{Fe:1,S:1},-100000,50.5,"solid","#b3854e"],["NiS","Sulfure de nickel",{Ni:1,S:1},-87864,47.2,"solid","#9caa78"],
 ["Fe2O3","Oxyde de fer",{Fe:2,O:3},-824200,103.9,"solid","#c46b50"],["SiO2","Silice",{Si:1,O:2},-910900,44.6,"solid","#dfcbb1"],
 ["CaCO3","Calcite",{Ca:1,C:1,O:3},-1206900,81.9,"solid","#e3e3d6"],["CaO","Oxyde de calcium",{Ca:1,O:1},-635100,42,"solid","#cfd6a8"],
 ["NaCl","Sel",{Na:1,Cl:1},-411200,50.5,"solid","#f1eee8"],["MgO","Oxyde de magnésium",{Mg:1,O:1},-601600,37.1,"solid","#a6c5a6"],
 ["Al","Aluminium",{Al:1},0,24.2,"solid","#c3d0db"],["Cu","Cuivre",{Cu:1},0,24.4,"solid","#d58b57"],["Zn","Zinc",{Zn:1},0,25.4,"solid","#9aaeb8"],
 ["Sn","Étain",{Sn:1},0,27,"solid","#bac4ce"],["Pb","Plomb",{Pb:1},0,26.7,"solid","#71748a"],["Mg","Magnésium",{Mg:1},0,24.9,"solid","#d3dad4"],
 ["Si","Silicium",{Si:1},0,19.8,"solid","#8393ac"],["Ag","Argent",{Ag:1},0,25.4,"solid","#dee7f1"],["Au","Or",{Au:1},0,25.4,"solid","#e8bc50"],
 ["Ti","Titane",{Ti:1},0,25.1,"solid","#a6a6b5"],["W","Tungstène",{W:1},0,24.3,"solid","#697481"],
 ["He","Hélium",{He:1},0,20.8,"gas","#f0b5b4"],["Ar","Argon",{Ar:1},0,20.8,"gas","#a98bde"],["Ne","Néon",{Ne:1},0,20.8,"gas","#e3a58a"],
 ["Al2O3","Alumine",{Al:2,O:3},-1675700,79,"solid","#e5e0d2"],["CuO","Oxyde de cuivre",{Cu:1,O:1},-155200,42.6,"solid","#5c5350"],
 ["ZnO","Oxyde de zinc",{Zn:1,O:1},-350500,40.3,"solid","#e6e5dc"],["Fe3O4","Magnétite",{Fe:3,O:4},-1118400,150.8,"solid","#414c57"],
 ["MgSiO3","Enstatite",{Mg:1,Si:1,O:3},-1545800,82,"solid","#9aa990"],["Mg2SiO4","Forstérite",{Mg:2,Si:1,O:4},-2172000,119,"solid","#9eb477"],
 // Neutral bookkeeping equivalent for solvated Na+ and Cl-, not a molecule.
 ["NaCl(aq)","Sel dissous",{Na:1,Cl:1},-407300,50.5,"solute","#9bd7da"],
 // Reference-state additions. Fixed phase, approximate constant Cp.
 ["B","Bore",{B:1},0,11.1,"solid","#736f73"],["Cr","Chrome",{Cr:1},0,23.35,"solid","#a8bdc9"],["Mn","Manganèse",{Mn:1},0,26.3,"solid","#8f91a1"],
 ["Co","Cobalt",{Co:1},0,24.8,"solid","#8294ba"],["Mo","Molybdène",{Mo:1},0,24.1,"solid","#a4a9b5"],["Pd","Palladium",{Pd:1},0,25.98,"solid","#c6c3bc"],
 ["Pt","Platine",{Pt:1},0,25.86,"solid","#c8c9d4"],["Kr","Krypton",{Kr:1},0,20.8,"gas","#91c2d0"],["Xe","Xénon",{Xe:1},0,20.8,"gas","#9c9bdf"]];
// Fusion temperatures (K) and latent heats (J/mol), rounded values.
// IUPAC DSC reference tables for Al/Cu/Ni/Sn/Pb/Zn/Ag/Au; other
// values approximate literature reference values. No metal boiling,
// alloy phase diagrams, pressure shift or solid-solid transitions yet.
const fusion=Object.freeze({Fe:[1811,13810],Ni:[1728,17042],Al:[933.473,10789],Cu:[1357.77,12928],Zn:[692.677,7068],Sn:[505.078,7168],Pb:[600.612,4782],Mg:[923,8480],Si:[1687,50210],Ag:[1234.93,11284],Au:[1337.33,12720],Ti:[1941,14150],W:[3695,35000]});
const species=Object.freeze(entries.map(([id,name,formula,hf,cp,phase,color],i)=>Object.freeze({id,name,formula:Object.freeze(formula),hf,cp,phase,color,i,fusion:fusion[id]?Object.freeze(fusion[id]):null,molarMass:Object.entries(formula).reduce((s,[e,n])=>s+atoms[e]*n,0)/1000,base:hf-cp*T0-(phase==="water"?LF:0)})));
const index=Object.freeze(Object.fromEntries(species.map(q=>[q.id,q.i]))),N=species.length,WATER=index.H2O,SALT=index.NaCl,SOLUTE=index["NaCl(aq)"];
const transitions=[{i:WATER,T:TM,L:LF},{i:WATER,T:TB,L:LV},...species.filter(q=>q.fusion).map(q=>({i:q.i,T:q.fusion[0],L:q.fusion[1]}))].sort((a,b)=>a.T-b.T);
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
 rule("calcite","Décomposition de la calcite",{CaCO3:1},{CaO:1,CO2:1},.25,T=>T>1100),
 rule("copperOxide","Oxydation du cuivre",{Cu:2,O2:1},{CuO:2},.025,T=>T>250),
 rule("magnetite","Oxydation de la magnétite",{Fe3O4:4,O2:1},{Fe2O3:6},.02,T=>T>300),
 rule("enstatite","Formation de silicate de magnésium",{MgO:1,SiO2:1},{MgSiO3:1},.025,T=>T>900),
 rule("forsterite","Formation de forstérite",{MgSiO3:1,MgO:1},{Mg2SiO4:1},.025,T=>T>900)]);
// Nominal condensed densities, kg/m³; approximate room-temperature values.
// Cell volume is a numerical packing capacity, not a pressure equation.
const density=Object.freeze({Fe:7874,Ni:8908,S:2070,C:2260,H2O:1000,FeS:4610,NiS:5500,Fe2O3:5250,SiO2:2650,CaCO3:2710,CaO:3340,NaCl:2160,MgO:3580,Al:2700,Cu:8960,Zn:7140,Sn:7310,Pb:11340,Mg:1740,Si:2330,Ag:10490,Au:19300,Ti:4500,W:19300,Al2O3:3950,CuO:6310,ZnO:5610,Fe3O4:5170,MgSiO3:3200,Mg2SiO4:3270,B:2340,Cr:7190,Mn:7210,Co:8900,Mo:10280,Pd:12020,Pt:21450});
const CELL_VOLUME=2e-6,CELL_HEIGHT=.01,G=9.81;
const bulkVolume=species.map(q=>q.phase==="solid"?q.molarMass/density[q.id]/.6:0);
function cell(){return {n:new Float64Array(N),H:0,wall:false}}
// Constant 25 C solubility approximation: 0.36 kg NaCl/kg water.
const SALT_RATIO=.36*species[WATER].molarMass/species[SALT].molarMass,SOLUTE_VOLUME=species[SALT].molarMass/2160;
const liquidVolume=species.map(q=>q.phase==="water"?q.molarMass/1000:q.fusion?q.molarMass/density[q.id]:0);
function fractions(q,s){
 if(q.phase==="gas")return {solid:0,liquid:0,gas:1};
 if(q.phase==="solute")return {solid:0,liquid:1,gas:0};
 if(q.phase==="water")return {solid:s.ice,liquid:s.liquid,gas:s.vapor};
 if(!q.fusion)return {solid:1,liquid:0,gas:0};
 const t=q.fusion[0],l=s.plateau===t?s.progress:s.T>=t?1:0;return {solid:1-l,liquid:l,gas:0}
}
function volume(c,s=state(c)){if(c.wall)return CELL_VOLUME;let v=0;for(let i=0;i<N;i++)if(c.n[i]){const p=fractions(species[i],s);v+=c.n[i]*(bulkVolume[i]*p.solid+liquidVolume[i]*p.liquid)}return v+c.n[WATER]*species[WATER].molarMass*s.ice/917+c.n[SOLUTE]*SOLUTE_VOLUME}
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
function molarH(q,T,solid=0,vapor=0){return q.base+q.cp*T+(q.phase==="water"?LF*(1-solid)+LV*vapor:q.fusion?q.fusion[1]*(1-solid):0)}
function state(c){
 const {base,C,moles}=totals(c),w=c.n[WATER];
 if(!moles)return {T:0,C:0,moles:0,ice:0,liquid:0,vapor:0,plateau:null,progress:0};
 const e=c.H-base,tol=1e-10*Math.max(1,Math.abs(c.H),Math.abs(base));if(e<-tol)throw Error("Énergie sous le minimum du modèle");
 const h=Math.max(0,e);let latent=0,T=0,plateau=null,progress=0;
 // Invert the monotonic enthalpy curve. Coincident transitions share
 // the same fractional progress; absent species introduce no plateaus.
 for(let k=0;k<transitions.length;){
  const t=transitions[k].T;let L=0;do{const p=transitions[k++];L+=c.n[p.i]*p.L}while(k<transitions.length&&transitions[k].T===t);
  if(!L)continue;
  const lo=C*t+latent;if(h<lo){T=(h-latent)/C;break}
  if(h<lo+L){T=t;plateau=t;progress=(h-lo)/L;break}
  latent+=L;
 }
 if(plateau===null&&T===0)T=(h-latent)/C;
 let ice=0,liquid=0,vapor=0;if(w){
  const melt=plateau===TM?progress:T>=TM?1:0,boil=plateau===TB?progress:T>=TB?1:0;
  ice=1-melt;liquid=melt-boil;vapor=boil
 }
 return {T,C,moles,ice,liquid,vapor,plateau,progress}
}
function transfer(a,b,i,n,s,dy=0,liquidOnly=false,vaporOnly=false){
 if(!(n>0)||a.wall||b.wall)return 0;const q=species[i],mobile=.08*s.liquid+s.vapor;
 // Mobile water carries its own phase enthalpy; no ice is transported.
 const vapor=q.phase==="water"?(vaporOnly?1:liquidOnly?0:s.vapor/Math.max(1e-100,mobile)):0;
 const h=molarH(q,s.T,q.fusion&&!liquidOnly?1:0,vapor),work=q.molarMass*G*CELL_HEIGHT*dy;
 // Upward diffusion spends gravitational potential energy. Refuse an
 // uphill flux if the parcel cannot supply it above the energy floor.
 if(h-q.base+work<0)return 0;
 n=Math.min(n,a.n[i]);
 // Solute follows liquid water only; vapor carries no dissolved salt.
 const waterLiquid=i===WATER?a.n[WATER]*s.liquid:0,carried=waterLiquid>0?Math.min(a.n[SOLUTE],a.n[SOLUTE]*n*(1-vapor)/waterLiquid):0;
 const H=n*h;a.n[i]-=n;b.n[i]+=n;a.H-=H;b.H+=H+n*work;
 if(carried>0)transfer(a,b,SOLUTE,carried,s,dy);return n
}
class Lab{
 constructor(w=96,h=64){if(!Number.isInteger(w)||!Number.isInteger(h)||w<2||h<2||w*h>16384)throw Error("Grille invalide");this.w=w;this.h=h;this.cells=Array.from({length:w*h},cell);this.time=0;this.events=new Float64Array(reactions.length);this.externalH=0;this.externalAtoms=Object.fromEntries(Object.keys(atoms).map(e=>[e,0]));this.externalMass=0;this.externalPotential=0;this.gravity=false;this.pressureFlow=false;this.ticks=0;this.dissolved=0;this.crystallized=0;this.electric=false;this.electrodes=new Float64Array(w*h).fill(NaN);this.electricalEnergy=0;this.circuit=null}
 at(x,y){if(!Number.isInteger(x)||!Number.isInteger(y)||x<0||y<0||x>=this.w||y>=this.h)throw Error("Cellule hors grille");return this.cells[y*this.w+x]}
 potential(){if(!this.gravity)return 0;let U=0;for(let i=0;i<this.cells.length;i++)U+=mass(this.cells[i])*G*CELL_HEIGHT*(this.h-1-Math.floor(i/this.w));return U}
 setGravity(enabled){const before=this.potential();this.gravity=!!enabled;this.externalPotential+=this.potential()-before;return this}
 setElectric(enabled){this.electric=!!enabled;this.circuit=null;return this}
 electrode(x,y,V){this.at(x,y);if(V!==null&&(!Number.isFinite(V)||Math.abs(V)>12))throw Error('Tension locale invalide');this.electrodes[y*this.w+x]=V===null?NaN:V;this.circuit=null;return this}
 electricalStep(dt){const circuit=typeof module!=="undefined"?require('./chem-circuit.js'):window.AstraCircuit;if(!circuit)throw Error('Module électrique absent');const q=circuit.solve(this,api);this.circuit=q;if(!q.valid)return;let J=0;for(let i=0;i<this.cells.length;i++){const e=q.power[i]*dt;this.cells[i].H+=e;J+=e}this.externalH+=J;this.electricalEnergy+=J}
 setPressureFlow(enabled){this.pressureFlow=!!enabled;return this}
 wall(x,y,enabled=true){const c=this.at(x,y);if(enabled&&c.n.some(n=>n>0))return false;c.wall=!!enabled;return true}
 add(x,y,id,n,T=T0){const c=this.at(x,y),i=idx(id),q=species[i];if(!Number.isFinite(n)||n<0||n>100||!Number.isFinite(T)||T<0||T>10000)throw Error("Apport invalide");if(c.wall)throw Error("Cellule occupée par une paroi");if(q.phase==="solute")throw Error("Le soluté se forme par dissolution");const H=n*molarH(q,T,Number(T<(q.fusion?q.fusion[0]:TM)),Number(T>=TB));c.n[i]+=n;c.H+=H;this.externalH+=H;this.externalMass+=n*q.molarMass;if(this.gravity)this.externalPotential+=n*q.molarMass*G*CELL_HEIGHT*(this.h-1-y);for(const [e,k] of Object.entries(q.formula))this.externalAtoms[e]+=k*n;return this}
 heat(x,y,J){const c=this.at(x,y),{base,moles}=totals(c);if(!Number.isFinite(J)||Math.abs(J)>1e8)throw Error("Chauffage invalide");if(!moles)return 0;const actual=Math.max(J,base-c.H);c.H+=actual;this.externalH+=actual;return actual}
 erase(x,y){const c=this.at(x,y);this.electrode(x,y,null);if(this.gravity)this.externalPotential-=mass(c)*G*CELL_HEIGHT*(this.h-1-y);c.wall=false;for(let i=0;i<N;i++){const q=species[i],n=c.n[i];this.externalMass-=n*q.molarMass;for(const [e,k] of Object.entries(q.formula))this.externalAtoms[e]-=n*k}this.externalH-=c.H;c.n.fill(0);c.H=0}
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
   const powders=bulkVolume.reduce((v,b,i)=>v+(b&&a.n[i]?b*a.n[i]*fractions(species[i],s).solid:0),0);
   if(powders>1e-15){
    // Down, then alternating diagonals; a wall cannot be crossed.
    for(const dx of [0,reverse?1:-1,reverse?-1:1]){
     if(x+dx<0||x+dx>=w||(dx&&this.cells[y*w+x+dx].wall))continue;
     const b=this.cells[(y+1)*w+x+dx];if(b.wall)continue;
     const fraction=Math.min(f,Math.max(0,CELL_VOLUME-volume(b))/powders);
     if(fraction<=1e-12)continue;
     for(let i=0;i<N;i++)if(bulkVolume[i]&&a.n[i])transfer(a,b,i,a.n[i]*fractions(species[i],s).solid*fraction,s,1);break
    }
   }
   const b=this.cells[(y+1)*w+x];if(!b.wall)this.moveLiquid(a,b,f,Infinity,1)
  }
  for(let y=h-1;y>=0;y--)for(let j=0;j<w-1;j++){
   const x=reverse?w-2-j:j,a=this.cells[y*w+x],b=this.cells[y*w+x+1];if(a.wall||b.wall)continue;
   const vA=volume(a),vB=volume(b);if(vA>vB)this.moveLiquid(a,b,f,(vA-vB)*.5*f,0);
   else if(vB>vA)this.moveLiquid(b,a,f,(vB-vA)*.5*f,0)
  }
 }
 moveLiquid(a,b,f,limit,dy){
  const s=state(a);if(!s.moles)return;
  let v=0;for(let i=0;i<N;i++)if(liquidVolume[i]&&a.n[i])v+=liquidVolume[i]*a.n[i]*fractions(species[i],s).liquid;
  if(a.n[WATER]*s.liquid>0)v+=a.n[SOLUTE]*SOLUTE_VOLUME;
  if(v<=1e-15)return;
  const k=Math.min(f,limit/v,Math.max(0,CELL_VOLUME-volume(b))/v);if(!(k>0))return;
  for(let i=0;i<N;i++)if(liquidVolume[i]&&a.n[i])transfer(a,b,i,a.n[i]*fractions(species[i],s).liquid*k,s,dy,true)

 }
 solution(c,dt){
  if(!(c.n[SALT]>0||c.n[SOLUTE]>0))return;
  const s=state(c),liquid=c.n[WATER]*s.liquid,capacity=liquid*SALT_RATIO,delta=capacity-c.n[SOLUTE];
  // Fixed-solubility relaxation. H is unchanged: the formation enthalpy
  // difference makes dissolution endothermic and precipitation exothermic.
  if(delta>0&&c.n[SALT]>0){
   const baseChange=species[SOLUTE].base-species[SALT].base;
   const n=Math.min(c.n[SALT],delta)*(-Math.expm1(-2*dt));
   const extent=Math.min(n,Math.max(0,c.H-totals(c).base)/baseChange*.999999);
   if(extent>0){c.n[SALT]-=extent;c.n[SOLUTE]+=extent;this.dissolved+=extent}
  }else if(delta<0){
   // Without liquid solvent the solute precipitates immediately; no
   // salt is destroyed when the water evaporates or freezes.
   const extent=Math.min(c.n[SOLUTE],-delta)*(liquid>0?-Math.expm1(-4*dt):1);
   c.n[SOLUTE]-=extent;c.n[SALT]+=extent;this.crystallized+=extent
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
 step(dt=.05){if(!Number.isFinite(dt)||dt<=0||dt>.1)throw Error("Pas local : 0 < dt ≤ 0,1 s");for(let y=0;y<this.h;y++)for(let x=0;x<this.w;x++){const i=y*this.w+x,a=this.cells[i];if(x+1<this.w)this.exchange(a,this.cells[i+1],dt);if(y+1<this.h)this.exchange(a,this.cells[i+this.w],dt,1)}if(this.gravity)this.settle(dt);for(const c of this.cells){this.react(c,dt);this.solution(c,dt)}if(this.electric)this.electricalStep(dt);this.time+=dt;this.ticks++;return this}
 inventory(){let H=0,mass=0;const elements=Object.fromEntries(Object.keys(atoms).map(e=>[e,0])),moles=new Float64Array(N);for(const c of this.cells){H+=c.H;for(let i=0;i<N;i++)moles[i]+=c.n[i]}for(let i=0;i<N;i++){const q=species[i],n=moles[i];mass+=n*q.molarMass;for(const [e,k] of Object.entries(q.formula))elements[e]+=k*n}const potential=this.potential();return {H,potential,totalEnergy:H+potential,mass,elements,moles:Array.from(moles),energyResidual:H+potential-this.externalH-this.externalPotential,massResidual:mass-this.externalMass,atomResidual:Math.max(...Object.keys(elements).map(e=>Math.abs(elements[e]-this.externalAtoms[e])))}}
}
const api={Lab,species,index,atoms,reactions,state,fractions,volume,mass,gasState,SALT_RATIO,R,CELL_VOLUME,CELL_HEIGHT,G,T0,TM,TB,LF,LV};
if(typeof module!=="undefined")module.exports=api;if(typeof window!=="undefined")window.AstraChemistry=api;
})();
