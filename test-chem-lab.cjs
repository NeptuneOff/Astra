"use strict";
const assert=require("node:assert/strict"),C=require("./chem-lab.js");
function near(a,b,t=1e-9){assert(Math.abs(a-b)<=t*Math.max(1,Math.abs(a),Math.abs(b)),a+" != "+b)}
function closed(l){const q=l.inventory();near(q.H,l.externalH,1e-10);near(q.mass,l.externalMass,1e-10);assert(q.atomResidual<1e-9);for(const c of l.cells){assert(c.n.every(n=>n>=0&&Number.isFinite(n)));assert(Number.isFinite(C.state(c).T))}}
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
