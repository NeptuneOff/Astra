"use strict";
const assert=require("node:assert/strict"),C=require("./chem-lab.js");
function near(a,b,t=1e-9){assert(Math.abs(a-b)<=t*Math.max(1,Math.abs(a),Math.abs(b)),a+" != "+b)}
function closed(l){const q=l.inventory();near(q.totalEnergy,l.externalH+l.externalPotential,1e-10);near(q.mass,l.externalMass,1e-10);assert(q.atomResidual<1e-9);for(const c of l.cells){assert(c.n.every(n=>n>=0&&Number.isFinite(n)));assert(Number.isFinite(C.state(c).T))}}
const l=new C.Lab(8,8);l.add(2,2,"Fe",1,700).add(2,2,"S",.5,700);for(let i=0;i<100;i++)l.step(.05);closed(l);assert(l.inventory().moles[C.index.FeS]>0);near(l.inventory().elements.Fe,1);near(l.inventory().elements.S,.5);assert(C.state(l.at(2,2)).T>700);
const w=new C.Lab(2,2);w.add(0,0,"H2O",1,250);const a=w.at(0,0);w.heat(0,0,75.3*(C.TM-250)+C.LF/2);near(C.state(a).T,C.TM);near(C.state(a).liquid,.5);w.heat(0,0,C.LF/2+75.3*(C.TB-C.TM)+C.LV/2);near(C.state(a).T,C.TB);near(C.state(a).vapor,.5);closed(w);for(let i=0;i<100;i++)w.step();closed(w);assert(w.at(1,1).n[C.index.H2O]>0);
// Transport of partially molten water must not carry the enthalpy of ice.
const partial=new C.Lab(2,2);partial.add(0,0,"H2O",1,250);partial.heat(0,0,75.3*(C.TM-250)+C.LF/2);
const source=partial.at(0,0),target=partial.at(1,0);partial.exchange(source,target,.05);
assert(target.n[C.index.H2O]>0);near(C.state(target).liquid,1,1e-8);assert(C.state(source).ice>.5);closed(partial);
const e=new C.Lab(3,3);e.add(1,1,"CaCO3",1,1500);for(let i=0;i<100;i++)e.step();closed(e);assert(e.inventory().moles[C.index.CaO]>0);assert(C.state(e.at(1,1)).T<1500);
const d=new C.Lab(4,4);d.add(0,0,"O2",2,300).add(3,3,"Fe",2,300).add(0,3,"SiO2",1,1500);for(let i=0;i<300;i++)d.step();closed(d);assert(d.inventory().moles[C.index.Fe2O3]>0);d.erase(0,0);d.heat(3,3,-1e8);closed(d);
const repeat=()=>{const l=new C.Lab(6,5);l.add(1,1,"Ni",1,800).add(1,1,"S",1,800).add(5,4,"N2",2,300);for(let i=0;i<40;i++)l.step();return l.inventory()};assert.deepEqual(repeat(),repeat());
assert.throws(()=>l.step(1));assert.throws(()=>l.add(-1,0,"Fe",1));assert.throws(()=>l.add(0,0,"foo",1));assert.throws(()=>l.add(0,0,"Fe",-1));
console.log(JSON.stringify({species:C.species.length,reactions:C.reactions.length,stoichiometry:true,energy:true,phasePlateaus:true,diffusion:true,conduction:true,deterministic:true}));

{
// Fixed field gravitational energy ledger and walls.
const l=new C.Lab(12,12).setGravity(true);
for(let x=0;x<12;x++)l.wall(x,10);
l.add(5,1,"SiO2",.1,298).add(6,1,"H2O",.05,298);
const before=l.inventory();for(let i=0;i<80;i++)l.step(.05);closed(l);
const after=l.inventory();assert(after.potential<before.potential);assert(after.H>before.H);
let powder=0,water=0;for(let y=7;y<10;y++)for(let x=0;x<12;x++){const c=l.at(x,y);powder+=c.n[C.index.SiO2];water+=c.n[C.index.H2O]}
assert(powder>.08&&water>.02);assert(l.cells.slice(120).every(c=>c.n.every(n=>n===0)));
assert.throws(()=>l.add(0,10,"Fe",1));assert.equal(l.wall(5,9),false);
l.setGravity(false);closed(l);l.setGravity(true);closed(l);l.erase(5,9);closed(l);
}
{
const l=new C.Lab(4,4).setGravity(true);
for(let x=0;x<4;x++)l.wall(x,1);
l.add(1,0,"O2",1,300).add(1,0,"H2O",.05,250);
for(let i=0;i<100;i++)l.step();closed(l);
assert(l.cells.slice(4).every(c=>c.n.every(n=>n===0)));
}
{
const l=new C.Lab(4,4).setGravity(true);l.add(1,3,"N2",1,300);for(let i=0;i<60;i++)l.step();
closed(l);assert(l.inventory().potential>0);assert(l.inventory().H<29.1*(300-C.T0));
}
console.log("Condensed settling, insulating walls and gravitational potential energy ledger passed");

{
// Approximate pressure-driven gas transport; closed chemical/thermal ledger.
const l=new C.Lab(8,4).setPressureFlow(true);
l.add(1,1,"N2",.0001,300).add(1,1,"O2",.0001,300);
const q=C.gasState(l.at(1,1));near(q.P,.0002*C.R*300/C.CELL_VOLUME);
const before=l.inventory();for(let i=0;i<300;i++)l.step(.05);closed(l);
assert(C.gasState(l.at(1,1)).P<q.P*.15);assert(C.gasState(l.at(7,3)).P>0);
near(l.inventory().totalEnergy,before.totalEnergy,1e-10);
const a=l.at(1,1);near(a.n[C.index.N2]/a.n[C.index.O2],1,1e-8);
}
{
const l=new C.Lab(4,4).setGravity(true).setPressureFlow(true);
for(let x=0;x<4;x++)l.wall(x,2);
l.add(1,0,"H2O",.001,420).add(1,0,"N2",.001,300);
for(let i=0;i<200;i++)l.step(.05);closed(l);
assert(l.cells.slice(8).every(c=>c.n.every(n=>n===0)));
assert(l.at(3,1).n[C.index.H2O]>0);
}
{
const l=new C.Lab(2,2).setPressureFlow(true);l.add(0,0,"H2O",.01,250);l.add(0,0,"N2",.00001,250);const ice=l.at(0,0).n[C.index.H2O];l.step();closed(l);near(l.at(0,0).n[C.index.H2O],ice);
}
console.log("Ideal-gas pressure, bulk transport, species mixing, vapor transport and wall tests passed");

{
// Test every implemented pure metal fusion plateau and reverse cooling.
for(const q of C.species.filter(q=>q.fusion)){
 const l=new C.Lab(2,2),[T,L]=q.fusion;l.add(0,0,q.id,.01,T-20);l.heat(0,0,.01*(q.cp*20+L/2));
 let s=C.state(l.at(0,0));near(s.T,T);near(C.fractions(q,s).liquid,.5,1e-8);
 l.heat(0,0,.01*(L/2+q.cp*20));s=C.state(l.at(0,0));near(s.T,T+20);near(C.fractions(q,s).liquid,1);
 l.heat(0,0,-.01*(L+q.cp*40));s=C.state(l.at(0,0));near(s.T,T-20);near(C.fractions(q,s).solid,1);closed(l);
}
}
{
const l=new C.Lab(2,2),a=C.species[C.index.Sn],b=C.species[C.index.Al],T=a.fusion[0],cp=a.cp+b.cp;
l.add(0,0,"Sn",1,300).add(0,0,"Al",1,300);l.heat(0,0,cp*(T-300)+a.fusion[1]*.25);
let s=C.state(l.at(0,0));near(s.T,T);near(C.fractions(a,s).liquid,.25);near(C.fractions(b,s).solid,1);
l.heat(0,0,a.fusion[1]*.75+cp*(b.fusion[0]-T)+b.fusion[1]*.6);
s=C.state(l.at(0,0));near(s.T,b.fusion[0]);near(C.fractions(a,s).liquid,1);near(C.fractions(b,s).liquid,.6);closed(l);
}
{
const l=new C.Lab(6,6).setGravity(true).setPressureFlow(true);for(let x=0;x<6;x++)l.wall(x,5);
l.add(2,0,"Al",.03,1100).add(2,0,"Cu",.03,1100);
for(let i=0;i<80;i++)l.step();closed(l);
assert(l.at(2,0).n[C.index.Al]<.015);assert(l.inventory().moles[C.index.Al]>.029999);assert(l.cells.slice(30).every(c=>c.n.every(n=>n===0)));
}
{
const l=new C.Lab(3,3);l.add(1,1,"MgO",1,1500).add(1,1,"SiO2",1,1500);for(let i=0;i<200;i++)l.step();closed(l);assert(l.inventory().moles[C.index.MgSiO3]>0);
}
console.log(JSON.stringify({species:C.species.length,reactions:C.reactions.length,metalFusion:C.species.filter(q=>q.fusion).length,multiMaterialPlateaus:true,liquidMetalTransport:true,mineralChemistry:true}));

{
// Solvent-limited equilibrium, enthalpy and reversible salt conservation.
const l=new C.Lab(2,2);l.wall(1,0);l.wall(0,1);l.add(0,0,"NaCl",.02,298.15).add(0,0,"H2O",.1,298.15);
const c=l.at(0,0),salt=C.index.NaCl,aq=C.index["NaCl(aq)"],cap=.1*C.SALT_RATIO;
for(let i=0;i<200;i++)l.step();closed(l);
near(c.n[aq],cap,1e-8);near(c.n[salt]+c.n[aq],.02);assert(C.state(c).T<298.15);
const n=c.n[aq];l.heat(0,0,10000);for(let i=0;i<10;i++)l.step();closed(l);assert(c.n[aq]<1e-12);near(c.n[salt],.02);assert(l.crystallized>=n*.999999);
l.heat(0,0,-1e8);closed(l);assert.throws(()=>l.add(0,0,"NaCl(aq)",1));
}
{
// Salt is transported with liquid water but never with vapor alone.
const l=new C.Lab(2,2);l.add(0,0,"NaCl",.001,300).add(0,0,"H2O",.05,300);
const c=l.at(0,0),aq=C.index["NaCl(aq)"];for(let i=0;i<200;i++)l.solution(c,.05);
const a=c.n[aq],h=c.n[C.index.H2O];l.exchange(c,l.at(1,0),.05);closed(l);
near(l.at(1,0).n[aq]/a,l.at(1,0).n[C.index.H2O]/h);
l.heat(0,0,5000);l.solution(c,.05);assert(c.n[aq]===0);closed(l);
}
{
const l=new C.Lab(8,8).setGravity(true).setPressureFlow(true);for(let x=0;x<8;x++)l.wall(x,7);
l.add(3,0,"NaCl",.002,300).add(3,0,"H2O",.05,300);
for(let i=0;i<150;i++)l.step();closed(l);assert(l.inventory().moles[C.index["NaCl(aq)"]]>0);near(l.inventory().elements.Na,.002);near(l.inventory().elements.Cl,.002);
}
console.log("Solubility saturation, cooling, crystallization, liquid-only solute transport and conservation passed");

{
// Analytic uniform series chain: four equal conductances in series.
const E=require("./chem-circuit.js"),l=new C.Lab(5,2).setElectric(true);
for(let x=0;x<5;x++)l.add(x,0,"Cu",.03,298.15);
l.electrode(0,0,1).electrode(4,0,0);
const q=E.solve(l,C),g=E.conductance(l.at(0,0),C);
assert(q.valid);for(let x=0;x<5;x++)near(q.V[x],1-x/4);
near(q.dissipation,g/4);near(q.sourcePower,q.dissipation);assert(q.residual<1e-9);
const before=l.inventory().H;l.electricalStep(.05);near(l.electricalEnergy,q.dissipation*.05);near(l.inventory().H-before,l.electricalEnergy);closed(l);
l.erase(2,0);const open=E.solve(l,C);assert(open.valid);near(open.dissipation,0);near(open.V[1],1);near(open.V[3],0);
l.add(2,0,"SiO2",.03,298.15);near(E.solve(l,C).dissipation,0);
}
{
const E=require("./chem-circuit.js"),l=new C.Lab(5,3);
for(let y=0;y<3;y++)for(let x=0;x<5;x++)l.add(x,y,"Cu",.03,298.15);
for(let y=0;y<3;y++){l.electrode(0,y,1);l.electrode(4,y,0)}
const q=E.solve(l,C);assert(q.valid);near(q.dissipation,3*E.conductance(l.at(0,0),C)/4);
l.erase(0,0);assert(Number.isNaN(l.electrodes[0]));assert.throws(()=>l.electrode(0,0,13));
}
{
const E=require("./chem-circuit.js"),l=new C.Lab(3,3);
l.add(0,0,"H2O",.05,298.15);near(E.conductance(l.at(0,0),C),0);
l.add(0,0,"NaCl",.002,298.15);for(let i=0;i<100;i++)l.solution(l.at(0,0),.05);
assert(E.conductance(l.at(0,0),C)>0);closed(l);
}
console.log("Kirchhoff series/parallel, open circuit, insulator, electrolyte conductance and Joule energy ledger passed");

{
const E=require("./chem-elements.js");assert.equal(E.elements.length,118);assert.equal(new Set(E.elements.map(e=>e.symbol)).size,118);assert(E.elements.every((e,i)=>e.Z===i+1));assert.equal(E.elements[117].symbol,"Og");
const available=E.elements.map(e=>E.availability(e,C));assert.equal(available.filter(a=>a.level==="pure").length,29);
assert.equal(E.availability(E.elements[0],C).level,"compound");assert.equal(E.availability(E.elements[117],C).level,"reference");
const l=new C.Lab(4,4).setPressureFlow(true);for(const id of ["B","Cr","Mn","Co","Mo","Pd","Pt","Kr","Xe"])l.add(1,1,id,.001,300);
for(let i=0;i<100;i++)l.step();closed(l);assert(Number.isFinite(C.volume(l.at(1,1))));
console.log(JSON.stringify({referenceElements:E.elements.length,pure:available.filter(a=>a.level==="pure").length,compoundOnly:available.filter(a=>a.level==="compound").length,species:C.species.length,depositable:C.species.filter(q=>q.phase!=="solute").length}));
}
