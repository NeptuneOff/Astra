"use strict";
const assert=require("node:assert/strict");
const {scenario,G,Engine,body}=require("./physics.js");
let count=0;
function check(name,condition){assert.ok(condition,name);console.log("PASS",name);count++}
let e=scenario("earth"),E=e.energy(),p=e.momentum(),o=e.orbit(e.bodies[1],e.bodies[0]);
check("Lunar period",Math.abs(o.period-27.3)<.2);
e.advance(28,20000);
check("Lunar energy",Math.abs((e.energy()-E)/E)<.001);
check("Linear momentum",Math.hypot(e.momentum().x-p.x,e.momentum().y-p.y)<1e-18);
let s=scenario("inner"),en=s.energy();s.advance(365.25,20000);
check("Solar energy one year",Math.abs((s.energy()-en)/en)<.002);
let c=scenario("collision"),mass=c.bodies.reduce((a,b)=>a+b.m,0);
c.advance(1,10000);
check("Collision mass",c.bodies.length===1&&Math.abs(c.bodies[0].m-mass)<1e-20);
check("Collision momentum",Math.abs(c.bodies[0].vx)<1e-15);
check("Compute budget",scenario("inner").advance(1e6,2).remaining>0);
check("Empty universe",scenario("empty").advance(1).advanced===1);
console.log(count+" tests passed; solar relative energy error: "+Math.abs((s.energy()-en)/en));
