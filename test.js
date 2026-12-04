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

const T=require("./climate.js");
const star={name:"Soleil",m:1,r:.00465,x:0,y:0},planet={name:"Terre",m:3e-6,r:4.26e-5,x:1,y:0};
const flux=T.flux(planet,[star,planet]),cl=T.init(planet),eq=T.equilibrium(cl,flux);
check("Earth irradiance",Math.abs(flux-1361)<2);
check("Earth equilibrium calibrated greenhouse",Math.abs(eq-288)<2);
check("Radiative cooling",T.evolve({...cl,temp:500},flux,86400)<500);
check("Radiative heating",T.evolve({...cl,temp:100},flux,86400)>100);
check("Thermal large step stability",Math.abs(T.evolve({...cl,temp:100},flux,1e15)-eq)<.001);
check("Solar Schwarzschild radius",Math.abs(T.schwarzschild(1)-2953)<10);
console.log(count+" total tests passed");

// Camera regression tests, independent of rendering.
const Camera=require("./camera.js"),cam=new Camera(),target={id:"p",x:2,y:3,r:.01};
cam.fit([target,{id:"s",x:-2,y:-1,r:.01}],800,600,true);
check("Camera geometric fit",cam.x===0&&Math.abs(cam.y-1)<1e-12);
let pos=cam.world(130,250,800,600);cam.zoom(10,130,250,800,600);for(let i=0;i<60;i++)cam.update(1/60,[]);let end=cam.world(130,250,800,600);
check("Cursor anchored zoom",Math.hypot(pos.x-end.x,pos.y-end.y)<1e-10);
cam.follow(target,true,800,600);for(let i=0;i<120;i++)cam.update(1/60,[target]);
check("Focus centers target",Math.hypot(cam.x-target.x,cam.y-target.y)<1e-6);
target.x+=100;cam.update(1/60,[target]);check("Tracking motion without lag",Math.abs(cam.x-target.x)<1e-6);
cam.zoom(2,100,100,800,600);check("Zoom preserves tracking",cam.lock==="p");
cam.pan(20,0);check("Pan unlocks tracking",cam.lock===null);
cam.follow(target);cam.update(.016,[]);check("Missing target unlocks camera",cam.lock===null);
check("Invalid camera restore rejected",!cam.restore({x:0,y:0,s:0}));
check("Valid camera restore",cam.restore({x:1,y:2,s:3})&&cam.s===3);
console.log(count+" total regression tests");
