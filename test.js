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

// Regression tests for v0.4–0.7.
const M=require("./matter.js"),U=require("./sandbox.js"),I=require("./impacts.js"),A=require("./astro.js"),S=require("./surface.js");
const P=require("./physics.js");let es=P.scenario("earth"),earth=es.bodies[0],moon=es.bodies[1];
check("Earth pressure",Math.abs(M.pressure(earth)-101325)<3000);
check("Earth density",Math.abs(M.density(earth)-5514)<20);
check("Roche limit",M.roche(moon,earth)>2.5*earth.r);
check("Rotation breakup",M.breakUp(earth)>1&&M.breakUp(earth)<2);
check("Ring mass",Math.abs(M.ring(earth,20,2*earth.r,3*earth.r,1e-10).reduce((a,b)=>a+b.m,0)-1e-10)<1e-22);
let fragSim=P.scenario("collision"),[fa,fb]=fragSim.bodies;fa.vx=.04;fb.vx=-.04;const fm=fa.m+fb.m;
fragSim.onMerge=(a,b,n)=>{M.combine(a,b,n);return I.fragment(a,b,n,12,1)};fragSim.advance(.01,10000);
check("Fragment system mass",Math.abs(fragSim.bodies.reduce((a,b)=>a+b.m,0)-fm)<1e-18);
check("Fragment momentum",Math.hypot(fragSim.momentum().x,fragSim.momentum().y)<1e-18);
check("Fragment creation",fragSim.bodies.length>2);
check("Stellar solar temperature",Math.abs(A.starTrack(1,0).temp-5772)<10);
check("Procedural count",A.generate("procedural",42,10).bodies.length===11);
check("Galactic disk count",A.generate("galaxy",42,64).bodies.length===65);
let surf=S.generate(42);surf.waterVolume=1.332e18;const radius=6371000,sea=S.seaLevel(surf,radius);
check("Surface water volume",Math.abs(S.volume(surf,sea,radius)/surf.waterVolume-1)<1e-10);
check("Surface area weights",Math.abs(S.weights.reduce((a,b)=>a+b,0)-1)<1e-12);
check("Polar night",S.dailyFlux(1.5,-.4,1361)===0);
S.evolve(surf,1361,.3,.61,10);check("Surface thermal finite",surf.temperature.every(Number.isFinite));
earth.surface=surf;const data=U.snapshot(es,new Camera(),earth.id,0);
check("Full save validates",U.validate(data).bodies[0].surface.height.length===1152);
const hist=new U.History();hist.push(data);check("Undo full snapshot",hist.undo({...data,t:1}).t===0);
console.log(count+" total regression tests");

// v0.8–0.11 regression tests.
const Lab=require("./lab.js"),Dyn=require("./dynamics.js"),Planet=require("./planet.js");
let pair=P.scenario("earth"),[te,tl]=pair.bodies;const prediction=Lab.predict(pair,tl.id,27.3,100);
check("N-body prediction completes",prediction.complete&&prediction.points.length===101);
check("Prediction does not mutate live engine",pair.t===0);
check("Lagrange points",Lab.lagrange(te,tl).length===5);
check("Earth atmosphere scale height",Dyn.scaleHeight(te)>7000&&Dyn.scaleHeight(te)<10000);
check("Earth atmosphere density",Dyn.airDensity(te,0)>1&&Dyn.airDensity(te,0)<1.4);
check("Earth water phase",Dyn.phase(te).phase==="Liquide possible");
let ss=P.body("Soleil",1,695700,1,0,0,0,"#ffcc00"),obs=P.body("Terre",3e-6,6371,0,0,0,0,"#7788ff"),occ=P.body("Occultant",1e-5,100000,.1,0,0,0,"#aaaaaa");
check("Full eclipse",Dyn.visibility(obs,ss,[obs,ss,occ])===0);
check("Unobstructed illumination",Dyn.visibility(obs,ss,[obs,ss])===1);
const ang=()=>pair.momentum().L+pair.bodies.reduce((a,b)=>a+.4*b.m*b.r*b.r*M.init(b).spin,0);let ang0=ang(),mom0=pair.momentum(),heat=Dyn.tidalKick(te,tl,1e5);
check("Tidal angular conservation",Math.abs(ang()-ang0)<1e-18);
check("Tidal linear momentum conservation",Math.hypot(pair.momentum().x-mom0.x,pair.momentum().y-mom0.y)<1e-18);
check("Tidal heat nonnegative",heat>=0);
let cometSim=Lab.scenarios("comet"),cometBody=cometSim.bodies[1];M.init(cometBody).composition=M.normalize({water:.6,rock:.4});let cm=cometBody.m;
check("Comet sublimation decreases mass",Dyn.comet(cometBody,cometSim.bodies,1)>0&&cometBody.m<cm);
let ssSim=Lab.scenarios("supernova"),sb=ssSim.bodies[0],sm=sb.m,sn=Dyn.starState(sb,1e7,20,true);
check("Supernova remnant",sn.phase==="Étoile à neutrons"&&sb.m===1.4);
check("Supernova mass conservation",Math.abs(sb.m+sn.debris.reduce((a,b)=>a+b.m,0)-sm)<1e-10);
let earth2=P.scenario("earth").bodies[0];M.init(earth2);const ec=require("./climate.js").init(earth2);S.ensure(earth2,42);let wc=Planet.waterCycle(earth2,10),wt=earth2.m*P.MS*M.init(earth2).composition.water;
check("Water phase mass conservation",Math.abs(wc.vapor+wc.condensed-wt)/wt<1e-12);
Planet.weather(earth2,10);check("Weather arrays",earth2.surface.humidity.length===1152&&earth2.surface.windX.every(Number.isFinite));
check("Habitability heuristic finite",Planet.habScore(earth2)>0&&Planet.habScore(earth2)<=100);
let bb=P.body("BH",1,2.953,0,0,0,0,"#000000");M.init(bb).type="blackhole";check("Hawking temperature",Planet.hawkingTemp(bb)>5e-8&&Planet.hawkingTemp(bb)<7e-8);
let splitBody=P.scenario("earth").bodies[0];let splitMass=splitBody.m,frags=Planet.split(splitBody,8,1);
check("Rupture mass conservation",Math.abs(splitBody.m+frags.reduce((a,b)=>a+b.m,0)-splitMass)<1e-18);
check("Rupture momentum conservation",Math.hypot(frags.reduce((a,b)=>a+b.m*(b.vx-splitBody.vx),0),frags.reduce((a,b)=>a+b.m*(b.vy-splitBody.vy),0))<1e-18);
check("TRAPPIST system",Lab.scenarios("trappist").bodies.length===8);
check("Protoplanetary disk",Lab.scenarios("formation").bodies.length===81);
let gal=Lab.scenarios("galaxymerge");check("Galaxy disk pair",gal.bodies.length===112&&gal.maxStep===1e8);
check("Scale-adaptive galaxy advance",gal.advance(10000,30).advanced>9999);
const timeTest=new Lab.Timeline(2);timeTest.record({t:1},0);timeTest.record({t:2},500);timeTest.record({t:3},1000);check("Timeline interval",timeTest.back().t===3&&timeTest.back().t===1);
const storage={v:null,getItem(){return this.v},setItem(k,v){this.v=v}};let library=new Lab.Library(storage);library.save("univers",{t:1});check("Library persistence",library.get("univers").t===1&&library.remove("univers").length===0);
check("Validated advanced snapshot",U.validate(U.snapshot(new P.Engine([earth2]),new Camera(),earth2.id,0)).bodies[0].surface.humidity.length===1152);
console.log(count+" total regression tests");

const Diag=require("./diagnostics.js");
check("Orbital resonance detection",Diag.resonance(2,3).p===3&&Diag.resonance(2,3).q===2);
let grav=Diag.field([ss],0,0);check("Gravity field",Math.abs(grav.x-P.G)<1e-14&&grav.y===0);
check("Weak-field deflection",Diag.lens(1,10,20,1).deflection>0);
check("Rotation flattening estimate",Diag.flattening(te)>0&&Diag.flattening(te)<=.4);
const bh1=P.body("BH A",30,88.59,-.001,0,0,0,"#000000"),bh2=P.body("BH B",30,88.59,.001,0,0,0,"#000000"),v=Math.sqrt(P.G*60/.002)/2;bh1.vy=-v;bh2.vy=v;
const gw=Diag.radiationGW(bh1,bh2);check("GW circular power",gw.power>0&&gw.mergerDays>0);
const beforeGW=Math.hypot(bh2.vx-bh1.vx,bh2.vy-bh1.vy);check("GW inspiral kick",Diag.gwKick(bh1,bh2,1)>0&&Math.hypot(bh2.vx-bh1.vx,bh2.vy-bh1.vy)<beforeGW);
check("HR stellar data",Diag.starPoints([ss,obs]).some(s=>s.name==="Soleil"));
console.log(count+" total regression tests");

const Mat=require("./materials.js"),Particle=require("./particles.js"),Eph=require("./ephemeris.js"),Hyd=require("./hydro.js");
const sa=P.body("a",1e-20,1,-1e-4,0,.001,0,"#ffffff"),sb2=P.body("b",1e-20,1,1e-4,0,-.001,0,"#ffffff"),sweep=new P.Engine([sa,sb2]);sweep.step(.2);
check("Swept collision prevents tunnelling",sweep.bodies.length===1&&Math.abs(sweep.t-.2)<1e-12&&sweep.events[0].t<.11);
const ba=P.body("a",1e-10,1,0,0,.001,0,"#ffffff"),bb2=P.body("b",1e-10,1,2*1000/P.AU,0,-.001,0,"#ffffff");
check("Oblique rebound dissipates energy",Mat.bounce(ba,bb2,.5)>0&&ba.vx<0&&bb2.vx>0);
check("Restitution coefficient",Math.abs(bb2.vx-ba.vx-.001)<1e-14);
const melt=Mat.state("water",Mat.data.water.cp*Mat.data.water.melt+Mat.data.water.Lf/2);
check("Latent heat plateau",melt.temperature===273.15&&Math.abs(melt.liquid-.5)<1e-10);
const me=P.scenario("earth").bodies[0];check("Pressure compression reduces radius",Mat.compressedRadius(me)<M.radiusFromComposition(me));
check("Positive radiogenic heating",Mat.radiogenic(me)>0);
const tracer=new Particle.Tracers(),traceHost=P.body("s",1,695700,0,0,0,0,"#ffcc00");
check("5000 restricted particles",tracer.ring(traceHost,5000,1,2,42)===5000);
const rtrace=Math.hypot(tracer.x[0],tracer.y[0]);for(let i=0;i<100;i++){tracer.kick([traceHost],.5);tracer.drift([traceHost],1);tracer.kick([traceHost],.5)}
check("Tracer circular orbit stability",Math.abs(Math.hypot(tracer.x[0],tracer.y[0])-rtrace)/rtrace<.0002);
const tr2=new Particle.Tracers();tr2.restore(tracer.snapshot());check("Tracer round trip",tr2.alive===5000&&tr2.x[0]===tracer.x[0]);
const epText="Center body name: Solar System Barycenter (0)\nOutput units : AU-D\nReference frame : Ecliptic of J2000.0\n$$SOE\n2451545.0, A.D. 2000-Jan-01 12:00:00.0000,1,2,3,4,5,6,\n$$EOE";
const ep=Eph.create([{code:"399",row:Eph.parse(epText)[0]}]);check("Horizons projection preserves planar vectors",ep.sim.bodies[0].x===1&&ep.sim.bodies[0].vy===5&&ep.sim.bodies[0].ephemeris.z===3);
check("Einstein ring symmetry",Diag.lensImages(1,100,200,0).ring);
check("Lens images bracket source",Diag.lensImages(1,100,200,1e-8).plus>0&&Diag.lensImages(1,100,200,1e-8).minus<0);
const hs=new Hyd.Hydro({count:100,speed:1.6}),hEnergy=hs.energy(),hMom=hs.momentum();for(let i=0;i<200;i++)hs.step();const hAfter=hs.momentum();
check("SPH momentum conservation",Math.hypot(hAfter.x-hMom.x,hAfter.y-hMom.y)<1e-12);
check("SPH mass conservation",Math.abs(hAfter.m-1)<1e-12);
check("SPH finite positive internal energy",hs.p.every(x=>Number.isFinite(x.u)&&x.u>0&&Number.isFinite(x.x)));
check("SPH test energy error below 5 percent",Math.abs((hs.energy()-hEnergy)/hEnergy)<.05);
const dsurf=S.generate(1,288,0);S.evolveDiurnal(dsurf,{flux:1361,albedo:.3,emissivity:1,days:1,phase:0,subsolar:0,rotation:0,capacity:1e6});
check("Local day and night insolation",S.insolation(0,0,0,0,1361)===1361&&S.insolation(0,Math.PI,0,0,1361)===0);
check("Diurnal thermal contrast",dsurf.temperature[12*S.W]>dsurf.temperature[12*S.W+24]);
let tsave=U.snapshot(new P.Engine([traceHost]),new Camera(),traceHost.id,0);tsave.tracers=tr2.snapshot();check("Validated tracer universe",U.validate(tsave).tracers.length===5000);
console.log(count+" total regression tests");

const Gal=require("./galaxy.js"),Rel=require("./relativity.js");
let gt=new Gal.Galaxy({count:600,halo:0,seed:42}),gr=Gal.tree(gt.p),ge=0;for(let i=0;i<60;i++){let a=Gal.acceleration(gt.p,gr,i,.5),b=Gal.exact(gt.p,i);ge+=Math.hypot(a.x-b.x,a.y-b.y)/Math.max(.05,Math.hypot(b.x,b.y))}
check("Barnes-Hut sampled force error below 2 percent",ge/60<.02);
check("NFW halo truncated mass",Math.abs(Gal.nfwMass(10,5)-5)<1e-12);
let bigGal=new Gal.Galaxy({count:5000,halo:2});bigGal.step();check("5000 massive galaxy particles evolve",bigGal.p.length===5000&&bigGal.p.every(b=>Number.isFinite(b.x)&&Number.isFinite(b.vx)));
let geo=new Rel.Geodesic({r:10,L:Rel.circularL(10),vr:0});for(let i=0;i<10000;i++)geo.step();
check("Schwarzschild stable circular orbit",Math.abs(geo.r-10)<1e-8&&Math.abs(geo.invariant()-geo.E**2)<1e-10);
let photoGeo=new Rel.Geodesic({r:3,L:Rel.circularL(3,true),vr:0,photon:true});for(let i=0;i<100;i++)photoGeo.step(.01);check("Schwarzschild photon sphere",Math.abs(photoGeo.r-3)<1e-8);
let falling=new Rel.Geodesic({r:10,L:0,vr:-.1});for(let i=0;i<5000&&!falling.captured;i++)falling.step();check("Schwarzschild radial capture",falling.captured);
check("Thin disk inner boundary",Rel.diskTemperature(10,1e-8,6)===0&&Rel.diskTemperature(10,1e-8,8)>0);
let rotCam=new Camera();rotCam.orient(1.2);let rw=rotCam.world(20,40,800,600),rs=rotCam.screen(rw.x,rw.y,800,600);check("Rotated camera inverse transform",Math.hypot(rs[0]-20,rs[1]-40)<1e-9);
rotCam.zoom(10,20,40,800,600);for(let i=0;i<60;i++)rotCam.update(.016,[]);let rw2=rotCam.world(20,40,800,600);check("Rotating camera zoom anchor",Math.hypot(rw.x-rw2.x,rw.y-rw2.y)<1e-10);
console.log(count+" total regression tests");

const Stellar=require("./stellar.js"),Atm=require("./atmosphere.js"),Geo=require("./geology.js"),GPU=require("./gpu.js"),Visual=require("./visual.js");
const atmosphereEarth=P.scenario("earth").bodies[0],profile0=Atm.profile(atmosphereEarth,0),profile10=Atm.profile(atmosphereEarth,10000),profile100=Atm.profile(atmosphereEarth,100000);
check("Layered atmosphere surface pressure",Math.abs(profile0.pressure-M.pressure(atmosphereEarth))/profile0.pressure<1e-12);
check("Layered atmosphere monotonic pressure",profile100.pressure<profile10.pressure&&profile10.pressure<profile0.pressure&&profile100.density>0);
const meteor=P.body("Météore",1e-17,.1,0,0,0,0,"#999999"),meteorMass=meteor.m;check("Meteor ablation removes mass",Atm.ablation(meteor,1e16)>0&&meteor.m<meteorMass);
const sun=P.scenario("inner").bodies[0];check("Solar wind rate positive",Stellar.windRate(sun)>0);
const puls=P.body("Pulsar",1.4,12,0,0,0,0,"#ffffff");M.init(puls).spin=2*Math.PI*86400/.1;puls.special={kind:"pulsar",magneticField:1e8};const ps=M.init(puls).spin;
check("Pulsar magnetic braking",Stellar.spinDown(puls,365.25)>0&&M.init(puls).spin<ps);
const acc=P.body("BH",10,29.53,0,0,0,0,"#000000");M.init(acc).type="blackhole";const accMass=acc.m;check("Accretion energy reservoir",Stellar.accumulateCapture(acc,{m:1})>0&&acc.m<accMass&&acc.special.accretionEnergy>0);
let geob=P.scenario("earth").bodies[0];M.init(geob);S.ensure(geob,42);geob.surface.temperature.fill(240);Geo.glaciers(geob,100);let geoTotal=M.init(geob).composition.water*geob.m*P.MS/1000,ice=Geo.iceVolume(geob.surface,geob.r*P.AU);check("Glacier formation conserves total water",ice>0&&Math.abs((ice+geob.surface.waterVolume-geoTotal)/geoTotal)<1e-12);
geob.surface.temperature.fill(320);Geo.glaciers(geob,1000);check("Glacier melting releases liquid",Geo.iceVolume(geob.surface,geob.r*P.AU)<ice);
const hmean=()=>geob.surface.height.reduce((a,v,i)=>a+v*S.weights[i],0),oldH=hmean();Geo.erosion(geob.surface,365250000);check("Area-weighted erosion conservation",Math.abs(hmean()-oldH)<1e-8);
let pixels=new Uint8ClampedArray(48*24*4);pixels.fill(255);Geo.importRelief(geob.surface,pixels,-100,100);check("Heightmap white elevation",geob.surface.height.every(h=>Math.abs(h-100)<1e-8));
const packed=GPU.pack(bigGal.p);check("WebGPU buffer packing",packed.state.length===20000&&packed.mass.length===5000&&packed.groups.length===5000);
const sprite=Visual.shade(geob,0,0,null);check("Pixel sprite alpha and size",sprite.data.length===64*64*4&&sprite.data[3]===0&&sprite.data[(32*64+32)*4+3]===255);
console.log(count+" total regression tests");

const j2000=require("./ephemeris-j2000.json"),jSys=Eph.create(j2000.entries),jEarth=jSys.sim.bodies.find(b=>b.name==="Terre"),jMoon=jSys.sim.bodies.find(b=>b.name==="Lune");
check("Bundled JPL epoch and ten bodies",j2000.jd===2451545&&jSys.sim.bodies.length===10);
check("JPL Earth-Moon projected distance",Math.hypot(jEarth.x-jMoon.x,jEarth.y-jMoon.y)*P.AU/1000>350000&&Math.hypot(jEarth.x-jMoon.x,jEarth.y-jMoon.y)*P.AU/1000<420000);
console.log(count+" total regression tests");

const Coupling=require("./coupling.js"),Orbital=require("./orbital.js");
const coupled=P.scenario("sphimpact"),coupledMass=coupled.bodies.reduce((a,b)=>a+b.m,0),coupledP=coupled.momentum(),coupledL=()=>coupled.momentum().L+coupled.bodies.reduce((a,b)=>a+.4*b.m*b.r*b.r*M.init(b).spin,0),lBefore=coupledL();let outcome=null;
coupled.onMerge=(a,b,n)=>{M.combine(a,b,n);require("./climate.js").init(n);outcome=Coupling.fragment(a,b,n,8,1);return outcome?.fragments||[]};
coupled.step(coupled.stepLimit(.1));let cP=coupled.momentum();
check("Live SPH impact yields resolved ejecta proxies",!!outcome&&coupled.bodies.length===9&&outcome.fraction>.1);
check("SPH outcome energy drift gate",outcome.error<.08);
check("Coupled collision mass conservation",Math.abs(coupled.bodies.reduce((a,b)=>a+b.m,0)-coupledMass)<1e-18);
check("Coupled collision linear momentum conservation",Math.hypot(cP.x-coupledP.x,cP.y-coupledP.y)<1e-18);
check("Coupled collision angular momentum conservation",Math.abs(coupledL()-lBefore)<1e-16);
const jA=P.body("Terre",3e-6,6371,0,0,0,0,"#ffffff"),jB=P.body("Satellite",1e-12,1,2*jA.r,0,0,0,"#ffffff"),jEngine=new P.Engine([jA,jB]),jBase=jEngine.acceleration();
Orbital.attach(jEngine,{fxJ2:true});const jPert=jEngine.acceleration(),jExpected=1+1.5*Orbital.j2(jEngine.bodies[0])/4;
check("Equatorial J2 force agrees with analytical expression",Math.abs(jPert[1].x/jBase[1].x-jExpected)<1e-12);
check("J2 pair force balances momentum",Math.abs(jPert[0].x*jA.m+jPert[1].x*jB.m)<1e-18);
jB.vy=Math.sqrt(P.G*jA.m/(2*jA.r));const jLive=new P.Engine([jA,jB]),jFlags={fxJ2:true};Orbital.attach(jLive,jFlags);
const jPred=Lab.predict(jLive,jB.id,.03,10,10000,x=>Orbital.attach(x,jFlags));for(let i=0;i<10;i++)jLive.advance(.003,10000);
const jLast=jPred.points.at(-1),jActual=jLive.bodies.find(x=>x.id===jB.id);
check("Shared orbital prediction matches live integration",jPred.complete&&Math.hypot(jLast.x-jActual.x,jLast.y-jActual.y)<1e-15);
console.log(count+" total regression tests");

const Flight=require("./flight.js"),film=new Flight.Flight();film.add({x:0,y:0,s:1,angle:3},3);film.add({x:10,y:4,s:100,angle:-3},4);
let filmMid=Flight.sample(film.frames,2);
check("Cinematic position interpolation",Math.abs(filmMid.x-5)<1e-12&&Math.abs(filmMid.y-2)<1e-12);
check("Cinematic logarithmic zoom",Math.abs(filmMid.s-10)<1e-12);
check("Cinematic shortest-angle rotation",Math.abs(filmMid.angle-Math.PI)<1e-12);
film.play();film.advance(4);check("Cinematic playback stops at endpoint",!film.running&&film.time===4);
const filmSave=U.snapshot(new P.Engine([traceHost]),new Camera(),traceHost.id,0);filmSave.flight=film.frames;
check("Cinematic path survives universe validation",U.validate(filmSave).flight.length===2);
console.log(count+" total regression tests");

const Replay=require("./replay.js");
const repEngine=P.scenario("earth"),repCamera=new Camera(),repInitial=U.snapshot(repEngine,repCamera,repEngine.bodies[0].id,0);repInitial.weatherAccum=.12;
const archive=new Replay.Replay();archive.start(repInitial,0);repEngine.advance(.1);const repMiddle=U.snapshot(repEngine,repCamera,repEngine.bodies[0].id,0);
check("Replay sampling interval",!archive.capture(repMiddle,20)&&archive.capture(repMiddle,100));
repEngine.advance(.1);const repFinal=U.snapshot(repEngine,repCamera,repEngine.bodies[0].id,0);archive.capture(repFinal,200);archive.stop();
check("Replay captures exact past body state",archive.at(0).bodies[0].x===repInitial.bodies[0].x&&archive.at(2).bodies[1].x===repFinal.bodies[1].x);
const importedReplay=new Replay.Replay();importedReplay.decode(archive.encode(),U.validate);check("Replay import preserves sampled state and accumulator",importedReplay.frames.length===3&&importedReplay.at(0).weatherAccum===.12&&importedReplay.at(1).bodies[1].x===repMiddle.bodies[1].x);
const mutableFrame=importedReplay.at(1);mutableFrame.bodies[0].x=123;check("Replay frame is immutable across previews",importedReplay.at(1).bodies[0].x===repMiddle.bodies[0].x);
let badReplay=false;try{const bad=JSON.parse(archive.encode());bad.frames.reverse();importedReplay.decode(JSON.stringify(bad),U.validate)}catch{badReplay=true}check("Replay rejects decreasing timestamps without replacing archive",badReplay&&importedReplay.frames.length===3);
let capReplay=new Replay.Replay();capReplay.start({t:0,payload:"x".repeat(6100000)},0);check("Replay memory cap rejects oversized state",!capReplay.recording&&!capReplay.frames.length);
function runFixed(snapshot){const engine=new P.Engine(U.clone(snapshot.bodies));engine.t=snapshot.t;Orbital.attach(engine,{fxJ2:true});const run=new Replay.Run(engine.t,1.3,.1);let thermal=0;while(!run.finished)run.advance(engine,64,dt=>{thermal+=dt;require("./climate.js").advance(engine.bodies,dt);M.advance(engine.bodies,dt)});return {engine,run,thermal}}
const ra=runFixed(repInitial),rb=runFixed(repInitial);
check("Fixed run reaches requested time",Math.abs(ra.engine.t-1.3)<1e-12&&Math.abs(ra.thermal-1.3)<1e-12&&ra.run.finished);
check("Fixed run reproducible from identical snapshot",JSON.stringify(ra.engine.bodies)===JSON.stringify(rb.engine.bodies)&&ra.run.calls===rb.run.calls);
const superStart=Lab.scenarios("supernova").bodies[0],superA=U.clone(superStart),superB=U.clone(superStart),dynReplay=require("./dynamics.js"),outA=dynReplay.starState(superA,1e7,20,true),outB=dynReplay.starState(superB,1e7,20,true);
check("Reproducible stellar ejecta IDs",outA.debris.length>0&&JSON.stringify(outA.debris)===JSON.stringify(outB.debris));
console.log(count+" total regression tests");

const Interior=require("./interior.js"),insideEarth=P.scenario("earth").bodies[0],earthProfile=Interior.solve(insideEarth),earthFine=Interior.solve(insideEarth,{resolution:192});
check("Birch-Murnaghan reference density at zero pressure",Interior.density("iron",0)===7874);
check("Birch-Murnaghan EOS inversion",Math.abs(Interior.pressure("rock",Interior.density("rock",1e11))/1e11-1)<1e-10);
check("Differentiated hydrostatic Earth converges",earthProfile&&earthProfile.error<1e-6&&earthProfile.radius*P.AU/1000>6000&&earthProfile.radius*P.AU/1000<7000);
check("Hydrostatic shell mass conservation",Math.abs(earthProfile.profile.reduce((s,p)=>s+p.mass,0)/(insideEarth.m*P.MS)-1)<1e-12);
check("Hydrostatic pressure decreases outward",earthProfile.profile.every((p,i,a)=>i===0||p.pressure<=a[i-1].pressure));
check("Hydrostatic central pressure and inertia range",earthProfile.centralPressure>1e11&&earthProfile.centralPressure<1e12&&earthProfile.inertiaFactor>.2&&earthProfile.inertiaFactor<.4);
check("Hydrostatic radial resolution convergence",Math.abs(earthFine.radius/earthProfile.radius-1)<.005);
const fiveEarth=Interior.solve({...insideEarth,m:insideEarth.m*5});
check("Super-Earth radius grows sub-linearly",fiveEarth.radius>earthProfile.radius&&fiveEarth.radius<earthProfile.radius*Math.cbrt(5));
check("EOS rejects gas giant or unsupported mass",Interior.solve(P.scenario("solar").bodies.find(b=>b.name==="Jupiter"))===null&&Interior.solve({...insideEarth,m:insideEarth.m*20})===null);
console.log(count+" total regression tests");

const World=require("./world.js");
const worldEarth=P.scenario("earth");S.ensure(worldEarth.bodies[0],42);
let worldInput=U.snapshot(worldEarth,new Camera(),worldEarth.bodies[0].id,0);worldInput.settings={speed:1,scenario:"earth",flags:{fxJ2:true,fxWeather:true,fxDiurnal:true,fxGlacier:true}};worldInput.weatherAccum=.12;
function worldRun(input,days,chunk,group=1){const w=World.create(input),run=new Replay.Run(w.sim.t,days,chunk);while(!run.finished){for(let i=0;i<group&&!run.finished;i++)run.advance(w.sim,64,w.finish)}return w.snapshot()}
const worldA=worldRun(worldInput,.4,.1,1),worldB=worldRun(worldInput,.4,.1,4);
check("Shared world grouping independent of worker message cadence",JSON.stringify(worldA)===JSON.stringify(worldB));
check("Shared world evolves surface weather",worldA.bodies[0].surface.humidity?.length===1152);
check("Shared world preserves input snapshot",worldInput.t===0&&!worldInput.bodies[0].surface.humidity);
const worldImpact=P.scenario("sphimpact"),impactInput=U.snapshot(worldImpact,new Camera(),worldImpact.bodies[0].id,0);impactInput.settings={speed:1,scenario:"sphimpact",flags:{fxSPH:true}};
const iw=World.create(impactInput);iw.sim.step(iw.sim.stepLimit(.1));check("Shared world handles live SPH impact",iw.sim.bodies.length===9&&iw.sim.events.some(e=>e.text.includes("SPH :")));
check("Shared world snapshot survives validation",U.validate(iw.snapshot()).bodies.length===9);
const resumeA=worldRun(worldInput,.4,.1),resumeB=worldRun(worldRun(worldInput,.2,.1),.2,.1);
check("Shared world resume keeps thermal and orbital state",JSON.stringify(resumeA.bodies)===JSON.stringify(resumeB.bodies)&&resumeA.weatherAccum===resumeB.weatherAccum);
console.log(count+" total regression tests");

const Kerr=require("./kerr.js");
check("Kerr Schwarzschild limit",Math.abs(Kerr.isco(0)-6)<1e-12&&Math.abs(Kerr.photonRadius(0)-3)<1e-12&&Kerr.horizon(0)===2);
check("Kerr spin dependent ISCO",Math.abs(Kerr.isco(.9,1)-2.32088304176)<1e-9&&Math.abs(Kerr.isco(.9,-1)-8.71735227961)<1e-9);
for(const dir of [-1,1]){
 const q=Kerr.circular(10,.9,dir),g=new Kerr.Geodesic({...q,a:.9});
 for(let i=0;i<5000;i++)g.step();
 check("Kerr circular orbit "+dir,Math.abs(g.r-10)<1e-7&&Math.abs(g.residual())<1e-10);
 const ph=Kerr.circular(0,.9,dir,true),p=new Kerr.Geodesic({...ph,a:.9,photon:true});for(let i=0;i<100;i++)p.step();
 check("Kerr equatorial photon orbit "+dir,Math.abs(p.r-ph.r)<1e-6&&Math.abs(p.E-1)<1e-10);
}
const kfall=new Kerr.Geodesic({r:6,a:.9,L:0,vr:-.2});for(let i=0;i<10000&&!kfall.captured;i++)kfall.step();
check("Kerr inward capture",kfall.captured&&Math.abs(kfall.r-Kerr.horizon(.9))<1e-10);
console.log(count+" total regression tests");

const Acc=require("./accretion.js");
const ac=new Acc.Cloud(),pm=1e-10,pr=Acc.radius(pm,3000),slow=.1*Math.sqrt(P.G*pm/pr);
function parcel(x,y,vx,vy,m=pm,r=pr){return [m,r,x,y,vx,vy,0,0]}
ac.p=[parcel(-pr,0,slow,0),parcel(pr,0,-slow,0)];ac.resolve([],0,()=>{});
check("Massive particles accrete at low velocity",ac.p.length===1&&ac.merges===1&&ac.mass()===2*pm&&Math.abs(ac.p[0][4])<1e-20);
const reb=new Acc.Cloud(),vReb=Math.sqrt(2*P.G*pm/pr)*.65;
reb.p=[parcel(-pr,0,vReb,0),parcel(pr,0,-vReb,0)];const rb0=reb.momentum();reb.resolve([],0,()=>{});
check("Moderate particle collision rebounds",reb.p.length===2&&reb.rebounds===1&&reb.p[0][4]<0&&reb.p[1][4]>0&&Math.abs(reb.momentum().x-rb0.x)<1e-20);
const frag=new Acc.Cloud(),vFrag=10*Math.sqrt(P.G*pm/pr);frag.p=[parcel(-pr,0,vFrag,slow),parcel(pr,0,-vFrag,-slow)];const fragP=frag.momentum();frag.resolve([],0,()=>{});
check("High energy impact produces fragments",frag.p.length===3&&frag.breakups===1&&Math.abs(frag.mass()-2*pm)<1e-24);
check("Fragmentation conserves momentum and angular momentum",Math.abs(frag.momentum().x-fragP.x)<1e-20&&Math.abs(frag.momentum().y-fragP.y)<1e-20&&Math.abs(frag.momentum().L-fragP.L)<1e-24&&frag.heat>0);
const reaction=new Acc.Cloud(),rp=P.body("Test",1e-6,5000,0,0,0,0,"#ffffff");reaction.p=[parcel(.01,0,0,0)];reaction.kick([rp],.1);
check("Massive particles gravitationally accelerate main bodies",rp.vx>0&&reaction.p[0][4]<0&&Math.abs(rp.m*rp.vx+reaction.momentum().x)<1e-24);
const c1=new Acc.Cloud(),c2=new Acc.Cloud(),diskOpts={host:rp,count:256,mass:1e-6,inner:.02,outer:.05,seed:42};c1.add(diskOpts);c2.add(diskOpts);check("Seeded massive disk reproducible",JSON.stringify(c1.snapshot())===JSON.stringify(c2.snapshot()));
const capInput=U.snapshot(new P.Engine([rp]),new Camera(),rp.id,0);capInput.cloud= new Acc.Cloud().snapshot();capInput.cloud.p=[parcel(rp.r+pr,0,-slow,0)];const capWorld=World.create(capInput),beforeMass=rp.m+pm;capWorld.sim.step(1e-5);
check("Massive parcel accretes onto main-world body",capWorld.state.cloud.p.length===0&&capWorld.state.cloud.captures===1&&Math.abs(capWorld.sim.bodies[0].m-beforeMass)<1e-20);
check("Massive particle model survives save validation",U.validate({...capInput,cloud:frag.snapshot()}).cloud.breakups===1);
const diskInput=U.snapshot(new P.Engine([rp]),new Camera(),rp.id,0);diskInput.cloud=c1.snapshot();const diskWorld=World.create(diskInput),diskMass=diskWorld.state.cloud.mass()+diskWorld.sim.bodies[0].m;diskWorld.sim.advance(.001,8);
check("Massive disk evolves in shared world without mass loss",Math.abs(diskWorld.state.cloud.mass()+diskWorld.sim.bodies[0].m-diskMass)<1e-18&&diskWorld.state.cloud.p.every(p=>p.every(Number.isFinite)));
console.log(count+" total regression tests");

const Fluid=require("./fluid.js"),sf=new Fluid.Fluid(),sfR=6371000/P.AU,sfM=3e-6;
sf.add({m:sfM,r:sfR,x:-1.1*sfR,y:0,vx:.003,vy:0},128,.32);sf.add({m:sfM*.2,r:sfR*.6,x:1.1*sfR,y:sfR*.4,vx:-.015,vy:0},64,.3);
const sfMass=sf.mass(),sfP=sf.momentum(),sfE=sf.energy(),sfInitial=sf.snapshot();
check("SPH material mass and differentiated iron core",Math.abs(sfMass-sfM*1.2)<1e-18&&Math.abs(sf.p.filter(p=>p[9]===0).reduce((s,p)=>s+p[0],0)-sfM*.38)<1e-18);
for(let i=0;i<80;i++){const dt=sf.limit([],.001);sf.kick([],dt/2);sf.drift(dt);sf.kick([],dt/2)}
check("SPH impact evolves continuous matter without scripted removal",sf.p.length===192&&sf.p.every(p=>p.every(Number.isFinite))&&JSON.stringify(sf.snapshot())!==JSON.stringify(sfInitial));
check("SPH pair forces conserve momentum",Math.hypot(sf.momentum().x-sfP.x,sf.momentum().y-sfP.y)<1e-20&&Math.abs(sf.momentum().L-sfP.L)<1e-22);
check("SPH shock produces heat",sf.p.some(p=>p[5]>0));
check("SPH impact energy drift bounded in reference encounter",Math.abs((sf.energy()-sfE)/sfE)<.08);
const fluidInput=U.snapshot(new P.Engine([]),new Camera(),null,0);fluidInput.fluid=sfInitial;const fw=World.create(fluidInput),ft=fw.sim.stepLimit(.001);fw.sim.step(ft);
check("Continuous fluid advances within main engine without rigid bodies",fw.sim.t>0&&fw.state.fluid.p.length===192&&JSON.stringify(fw.state.fluid.snapshot())!==JSON.stringify(sfInitial));
check("SPH save validates and retains material state",JSON.stringify(U.validate(fw.snapshot()).fluid)===JSON.stringify(fw.state.fluid.snapshot()));
const solid=P.body("Host",1e-6,5000,.001,0,0,0,"#ffffff"),localFluid=new Fluid.Fluid();localFluid.add({m:1e-8,r:1e-5,x:0,y:0,vx:0,vy:0},32,.32);const fp0=localFluid.momentum();localFluid.kick([solid],.0001);
check("SPH gravity acts reciprocally on rigid bodies",solid.vx<0&&localFluid.momentum().x>0&&Math.abs(localFluid.momentum().x-fp0.x+solid.m*solid.vx)<1e-21);
console.log(count+" total regression tests");

{
const f=new Fluid.Fluid(),R=4e-5,m=3e-6;
f.add({m,r:R,x:0,y:0,vx:0,vy:0,matter:{spin:3}},1024,.32,{iron:.32,rock:.6,water:.08});
check("SPH conversion retains all three material masses", [0.32,.6,.08].every((v,k)=>Math.abs(f.p.filter(p=>p[9]===k).reduce((s,p)=>s+p[0],0)-m*v)<1e-18));
check("SPH conversion preserves initial spin angular momentum",Math.abs(f.momentum().L-.4*m*R*R*3)<1e-25);
const exact=f.forces([],0),fast=f.forces([],.45),warm=f.forces([],.45);
let err=0,norm=0,px=0,py=0,L=0;for(let i=0;i<f.p.length;i++){err+=(exact.ax[i]-fast.ax[i])**2+(exact.ay[i]-fast.ay[i])**2;norm+=exact.ax[i]**2+exact.ay[i]**2;const p=f.p[i];px+=p[0]*fast.ax[i];py+=p[0]*fast.ay[i];L+=p[0]*(p[1]*fast.ay[i]-p[2]*fast.ax[i])}
check("Symmetric tree force error below 10 percent RMS",Math.sqrt(err/norm)<.1);
check("Tree accepts distant nodes and reduces direct pair evaluations",fast.stats.approx>0&&fast.stats.exact<1024*1023/4);
check("Tree force and torque conserve momentum",Math.hypot(px,py)<1e-18&&Math.abs(L)<1e-22);
check("Cached SPH force is numerically identical",warm.ax.every((a,i)=>a===fast.ax[i])&&warm.ay.every((a,i)=>a===fast.ay[i]));
f.kick([],1e-7);f.drift(1e-7);check("Geometry cache invalidates after drift",f.cache===null);
const two=new Fluid.Fluid();two.add({m,r:R,x:-3*R,y:0,vx:0,vy:0},128,.32);two.add({m:m*.5,r:R*.7,x:3*R,y:0,vx:0,vy:0},128,.2);
const groups=two.clusters();check("Disconnected SPH material structures detected",groups.length===2&&Math.abs(groups[0].m-m)<1e-18);
const x=P.body("Rock A",m,6371,-1.1*R,0,.001,0,"#abcdef"),y=P.body("Rock B",m,6371,1.1*R,0,-.001,0,"#abcdef");
const snap=U.snapshot(new P.Engine([x,y]),new Camera(),x.id,0);snap.settings={speed:1,scenario:"collision",flags:{fxFluidAuto:true,fxFluidTide:true}};
const aw=World.create(snap);aw.sim.stepLimit(.01);
check("Ordinary rigid encounter automatically becomes continuous material",aw.sim.bodies.length===0&&aw.state.fluid.p.length===1536&&Math.abs(aw.state.fluid.mass()-2*m)<1e-18);
check("Auto-resolution has a dynamic step budget",aw.sim.stepBudget(400)<10);
check("Auto-resolution survives snapshot validation",U.validate(aw.snapshot()).settings.flags.fxFluidAuto&&U.validate(aw.snapshot()).fluid.p.length===1536);
snap.settings.flags.fxFluidAuto=false;const old=World.create(snap);old.sim.stepLimit(.01);check("Legacy rigid physics remains available",old.sim.bodies.length===2&&old.state.fluid.p.length===0);
const large=new Fluid.Fluid();large.add({m,r:R,x:0,y:0,vx:0,vy:0},8192,.32);check("8192 SPH particles can be initialized and saved",Fluid.MAX===65536&&U.validate({...snap,bodies:[],fluid:large.snapshot()}).fluid.p.length===8192);
}
console.log(count+" total regression tests");

{
const f=new Fluid.Fluid(),host=P.body("Host capture",1e-6,5000,0,0,0,0,"#abcdef"),m=1e-9,rad=host.r*.1;
f.add({m,r:rad,x:host.r*.8,y:0,vx:-.0001,vy:.0002},32,.25);
const input=U.snapshot(new P.Engine([host]),new Camera(),host.id,0);input.fluid=f.snapshot();input.settings={speed:1,scenario:"empty",flags:{fxFluidAuto:false}};
const w=World.create(input),q=w.sim.bodies[0],mass0=q.m+w.state.fluid.mass(),p0=w.state.fluid.momentum(),x0=q.m*q.vx+p0.x,y0=q.m*q.vy+p0.y;
w.sim.step(w.sim.stepLimit(.000001));const q1=w.sim.bodies[0],p1=w.state.fluid.momentum();
check("Rigid host captures intersecting continuous SPH particles",w.state.fluid.p.length===0&&w.sim.events.some(e=>e.text.includes("absorbe")));
check("SPH capture conserves total mass",Math.abs(q1.m+w.state.fluid.mass()-mass0)<1e-18);
check("SPH capture conserves total linear momentum",Math.hypot(q1.m*q1.vx+p1.x-x0,q1.m*q1.vy+p1.y-y0)<1e-20);
}
console.log(count+" total regression tests");

{
const f=new Fluid.Fluid(),R=4e-5,m=3e-6;f.add({m,r:R,x:0,y:0,vx:0,vy:0},512,.32);
const p0=f.momentum(),mass=f.mass(),result=f.balance();
check("Hydrostatic initialization reduces discrete force residual",result.after<result.before*.95&&result.blend>0);
check("Hydrostatic initialization leaves mass and momentum unchanged",f.mass()===mass&&JSON.stringify(f.momentum())===JSON.stringify(p0));
const a=new Fluid.Fluid();a.add({m,r:R,x:0,y:0,vx:0,vy:0},128,.32,null,true);
const t=a.limit([],1),boost=new Fluid.Fluid();boost.restore(a.snapshot());for(const p of boost.p){p[3]+=1;p[4]-=.7}
check("Local SPH timestep is Galilean invariant",Math.abs(boost.limit([],1)/t-1)<1e-10);
const far=new Fluid.Fluid();far.restore(a.snapshot());far.add({m,r:R,x:1000*R,y:0,vx:1,vy:0},128,.32,null,true);
check("Separated fast bodies do not impose artificial global flow Courant constraint",far.limit([],1)>t*.8);
const sys=new Fluid.Fluid(),d=12*R;sys.add({m,r:R,x:0,y:0,vx:0,vy:0},128,.32,null,true);sys.add({m:m*.01,r:R*.2,x:d,y:0,vx:0,vy:Math.sqrt(P.G*m/d)},64,.25,null,true);
const cold=sys.clusters();sys.forces();const warm=sys.clusters();
check("Bound structure diagnostics independent of geometry cache",cold.length===warm.length&&cold.every((q,i)=>q.bound===warm[i].bound&&Math.abs(q.binding-warm[i].binding)<1e-20));
check("Self-bound aggregate and detached satellite candidate identified",cold.length===2&&cold.every(q=>q.bound)&&cold[1].orbit?.candidate&&cold[1].orbit.e<.02);
const hot=new Fluid.Fluid();hot.restore(a.snapshot());for(const p of hot.p)p[5]=p[8]*100;
check("Hot unbound matter is not labeled a bound aggregate",hot.clusters()[0].bound===false);
}
console.log(count+" total regression tests");

{
const f=new Fluid.Fluid(),R=4e-5,m=3e-6;f.add({m,r:R,x:0,y:0,vx:.002,vy:.003,matter:{spin:1}},512,.32,null,true);
for(let i=0;i<32;i++)f.p[i][5]=.5*f.p[i][8];
const before=f.momentum(),mass=f.mass(),n=f.p.length,mat=f.p.filter(q=>q[9]===0).reduce((s,p)=>s+p[0],0),q=f.refine();
check("Shock refinement subdivides a bounded local population",q.added>0&&q.added<=n/8&&f.p.length===n+q.added&&q.error<=.02);
check("Particle refinement conserves total and material mass",Math.abs(f.mass()-mass)<1e-18&&Math.abs(f.p.filter(q=>q[9]===0).reduce((s,p)=>s+p[0],0)-mat)<1e-18);
const after=f.momentum();check("Particle refinement conserves linear and angular momentum",Math.hypot(after.x-before.x,after.y-before.y)<1e-20&&Math.abs(after.L-before.L)<1e-22);
const snap=f.snapshot();check("Refined particles survive save roundtrip",JSON.stringify(Fluid.validate(snap))===JSON.stringify(snap));
}
console.log(count+" total regression tests");

{
const f=new Fluid.Fluid();f.add({m:3e-6,r:4e-5,x:1e-3,y:0,vx:0,vy:.004},512,.32,null,true);
const packed=f.pack(),restored=Fluid.unpack(packed);
check("Float64 particle transport preserves entire state exactly",packed.byteLength===512*10*8&&JSON.stringify(restored)===JSON.stringify(f.snapshot()));
let invalid=false;try{Fluid.unpack(new Float32Array(10))}catch{invalid=true}
check("Particle transport rejects wrong precision",invalid);
const d=U.snapshot(new P.Engine([]),new Camera(),null,0);d.fluid=f.snapshot();const w=World.create(d),partial=w.snapshot(true);
check("Worker snapshot can omit particle arrays for transfer",!Object.hasOwn(partial,"fluid")&&JSON.stringify(U.validate({...partial,fluid:Fluid.unpack(w.state.fluid.pack())}).fluid)===JSON.stringify(d.fluid));
}
console.log(count+" total regression tests");

{
const Enc=require("./encounter.js"),q=Enc.setup({mass:1,radius:6371,ratio:.25,impactorRadius:4000,speed:20,offset:.7,count:2048}),a=q.a,b=q.b;
check("Custom impact preserves requested masses, radii and particle count",Math.abs(b.m/a.m-.25)<1e-14&&Math.abs(a.r*P.AU/1000-6371)<1e-9&&Math.abs(b.r*P.AU/1000-4000)<1e-9&&q.n1+q.n2===2048);
check("Custom impact starts barycentrically at specified velocity and offset",Math.hypot(a.m*a.x+b.m*b.x,a.m*a.y+b.m*b.y)<1e-20&&Math.abs(a.m*a.vx+b.m*b.vx)<1e-20&&Math.abs((a.vx-b.vx)*P.AU/P.DAY/1000-20)<1e-10&&Math.abs((b.y-a.y)/(a.r+b.r)-.7)<1e-12);
check("Custom impact starts without initial geometric overlap",Math.hypot(b.x-a.x,b.y-a.y)>a.r+b.r&&a.vx>b.vx);
let rejected=false;try{Enc.setup({count:65537})}catch{rejected=true}check("Custom impact rejects invalid resolution",rejected);
}
console.log(count+" total regression tests");

{
const f=new Fluid.Fluid();f.add({m:3e-6,r:4e-5,x:0,y:0,vx:0,vy:0},256,.32);
f.geometry(0);const builds=f.neighbourBuilds;
for(let i=0;i<f.p.length;i++){f.p[i][1]+=(i%2===0?1:-1)*.07*f.p[i][6];f.p[i][2]+=.02*f.p[i][6]}f.cache=null;
const g=f.geometry(0),rho=f.density();check("Buffered neighbour reuse evaluates exact current support",f.neighbourBuilds===builds&&f.neighbourReuses>0&&rho.every((x,i)=>Math.abs(x-g.rho[i])<=1e-12*Math.abs(x)));
f.p[0][1]+=.3*f.p[0][6];f.cache=null;const g2=f.geometry(0);check("Neighbour buffer rebuilds when displacement exceeds skin",f.neighbourBuilds===builds+1&&f.density().every((x,i)=>Math.abs(x-g2.rho[i])<=1e-12*Math.abs(x)));
f.p[0][6]*=1.5;f.cache=null;f.geometry(0);check("Neighbour buffer invalidates when smoothing changes",f.neighbourBuilds===builds+2);
const mixed=new Fluid.Fluid();mixed.add({m:3e-6,r:4e-5,x:0,y:0,vx:0,vy:0},128,.32);mixed.add({m:3e-7,r:2e-5,x:7e-5,y:0,vx:0,vy:0},64,.3);
mixed.geometry(0);for(let i=0;i<mixed.p.length;i++)mixed.p[i][1]+=(i%3-1)*.15*mixed.p[i][6];mixed.cache=null;const gm=mixed.geometry(0);check("Variable smoothing lengths preserve exact neighbours under buffer reuse",mixed.density().every((x,i)=>Math.abs(x-gm.rho[i])<=1e-12*Math.abs(x)));
const snap=U.snapshot(new P.Engine([]),new Camera(),null,0);snap.fluid=f.snapshot();const owned=U.validate(snap,true);check("Trusted worker validation avoids duplicate particle copies",owned.fluid.p===snap.fluid.p);const adopted=new Fluid.Fluid();adopted.restore(owned.fluid,true);check("Validated transferred state is adopted without clone",adopted.p===owned.fluid.p&&adopted.cache===null);
const detached=U.validate(snap);check("Ordinary save validation still clones particle state",detached.fluid.p!==snap.fluid.p);
}
console.log(count+" total regression tests");

{
const S=require("./sph-world.js"),Session=require("./sph-session.js");
for(const name of S.scenes){const f=S.scene(name,128);check("Pure SPH scenario "+name, f.p.length===(name==="empty"?0:128)&&f.p.every(p=>p.every(Number.isFinite)))}
const w=new S.World().reset("fluidimpact",128),mass=w.fluid.mass(),mom=w.fluid.momentum(),before=w.snapshot();const a=w.advance(10,4);
check("Pure SPH runtime evolves impact material",a.steps>0&&w.t>0&&JSON.stringify(w.snapshot().fluid)!==JSON.stringify(before.fluid));
check("Pure SPH runtime conserves mass and momentum",Math.abs(w.fluid.mass()-mass)<1e-18&&Math.hypot(w.fluid.momentum().x-mom.x,w.fluid.momentum().y-mom.y)<1e-20);
let rejected=false;try{S.validate({...w.snapshot(),bodies:[{}]})}catch{rejected=true}check("Pure SPH runtime rejects rigid-body saves",rejected);
const restored=new S.World().restore(w.snapshot());check("Pure SPH snapshot roundtrip",JSON.stringify(restored.snapshot())===JSON.stringify(w.snapshot()));
const handle=Session(S,Fluid,()=>0);const first=handle({id:1,type:"scene",scene:"fluidimpact",count:128});const next=handle({id:2,type:"advance",seconds:1,budget:2});check("Persistent pure SPH session transfers Float64 state",first.particles instanceof Float64Array&&next.particles.length===1280&&next.t>0&&next.diagnostics===first.diagnostics);
const empty=handle({id:3,type:"scene",scene:"empty",count:128});check("Pure SPH empty scene clears all material",empty.particles.length===0);
const add=handle({id:4,type:"add",body:{mass:1,radius:6371,count:128,x:0,y:0,vx:0,vy:0,iron:.32,water:.1}});check("Pure SPH placement creates only continuous material",add.particles.length===1280&&Math.abs(add.diagnostics.mass*332946-1)<1e-12);
}
console.log(count+" total regression tests");

{
const Grid=require("./gravity-grid.js"),cam={x:0,y:0,s:1e6,angle:0},w=800,h=600,m=3e-6,p=new Float64Array([m,0,0,0,0,0,1e-6,1,1,1]),src=Grid.sources(p,cam,w,h);
check("Gravity grid preserves projected particle mass",src.length===1&&src[0].m===m);
const a=Grid.field(450,300,src,cam.s),b=Grid.field(500,300,src,cam.s),expected=P.G*P.AU/P.DAY**2*cam.s**2*m*50/(2500+4)**1.5;
check("Gravity grid uses softened inverse square acceleration",a[0]<0&&a[1]===0&&Math.abs(a[0]+expected)<1e-10&&Math.abs(a[0]/b[0]-4)<.02);
const q=Grid.warp(450,300,src,cam.s,50,1);check("Grid bends toward mass with bounded amplitude",q[0]<450&&q[0]>414&&q[1]===300);
check("Empty field and zero strength preserve grid points",Grid.warp(450,300,[],cam.s,50,1)[0]===450&&Grid.warp(450,300,src,cam.s,50,0)[0]===450);
const symmetric=Grid.sources(new Float64Array([...p.slice(0,1),-.0001,0,...p.slice(3),...p.slice(0,1),.0001,0,...p.slice(3)]),cam,w,h);check("Gravity grid superposes opposing masses",Math.hypot(...Grid.field(400,300,symmetric,cam.s))<1e-12);
const flat=Grid.mesh(p,cam,w,h,0),warped=Grid.mesh(p,cam,w,h,1);check("Grid mesh deforms while retaining identical topology",flat.lines.length===warped.lines.length&&flat.lines.some((l,i)=>l.some((v,j)=>v!==warped.lines[i][j]))&&warped.lines.every(l=>l.every(Number.isFinite)));
}
console.log(count+" total regression tests");

{
const S=require("./sph-world.js"),Enc=require("./encounter.js"),s={seed:12345,variation:.35};
for(const name of S.scenes.filter(n=>n!=="empty")){
 const a=S.scene(name,256,s),b=S.scene(name,256,s),c=S.scene(name,256,{...s,seed:54321});
 check("Seed reproduces initial scene "+name,JSON.stringify(a.snapshot())===JSON.stringify(b.snapshot()));
 check("Different seeds vary initial matter "+name,JSON.stringify(a.snapshot())!==JSON.stringify(c.snapshot())&&Math.abs(a.mass()-c.mass())<1e-18&&Math.hypot(a.momentum().x,a.momentum().y)<1e-20);
}
const standard=S.scene("fluidimpact",256),zero=S.scene("fluidimpact",256,{seed:912,variation:0});check("Zero variation preserves standard initial state",JSON.stringify(standard.snapshot())===JSON.stringify(zero.snapshot()));
const opts={...s,mass:1,radius:6371,ratio:.25,impactorRadius:4000,speed:20,offset:.7},q=Enc.setup({...opts,count:256}),f=S.scene("fluidcustom",256,opts),center=(parts)=>{let m=0,x=0,y=0,vx=0,vy=0;for(const p of parts){m+=p[0];x+=p[0]*p[1];y+=p[0]*p[2];vx+=p[0]*p[3];vy+=p[0]*p[4]}return {m,x:x/m,y:y/m,vx:vx/m,vy:vy/m}};
const a=center(f.p.slice(0,q.n1)),b=center(f.p.slice(q.n1));check("Custom collision retains exact specified macroscopic parameters",Math.abs(b.m/a.m-.25)<1e-12&&Math.abs((a.vx-b.vx)*P.AU/P.DAY/1000-20)<1e-10&&Math.abs((b.y-a.y)/(q.a.r+q.b.r)-.7)<1e-12);
const w=new S.World().reset("fluidimpact",256,s),snap=w.snapshot(),restored=new S.World().restore(snap);check("Seed and variation survive save restore",restored.seed===s.seed&&restored.variation===s.variation&&JSON.stringify(restored.snapshot())===JSON.stringify(snap));
let rejected=false;try{S.scene("fluidimpact",256,{seed:-1,variation:1})}catch{rejected=true}check("Invalid launch seed rejected",rejected);
const g=new Fluid.Fluid();g.add({m:3e-6,r:4e-5,x:0,y:0,vx:0,vy:0},256,.32);g.geometry(0);const buffer=g.geometryBuffer,kernel=g.kernelBuffer;g.drift(1e-7);g.geometry(0);check("SPH scratch buffers reused after drift",g.geometryBuffer===buffer&&g.kernelBuffer===kernel&&g.density().every((v,i)=>Math.abs(v-g.cache.rho[i])<=1e-12*Math.abs(v)));
}
console.log(count+" total regression tests");

{
const GPU=require("./sph-gpu.js"),S=require("./sph-world.js"),f=S.scene("fluidimpact",128,{seed:7,variation:.35}),p=f.snapshot().p,s=GPU.pack(p),restored=GPU.unpack(p,s,s.state,0);
check("GPU normalized packing preserves immutable material fields",restored.every((q,i)=>[0,6,7,8,9].every(k=>q[k]===p[i][k])));
check("GPU Float32 roundtrip stays within normalized precision",restored.every((q,i)=>Math.hypot(q[1]-p[i][1],q[2]-p[i][2])<s.L*1e-6&&Math.hypot(q[3]-p[i][3],q[4]-p[i][4])<s.V*1e-6));
const shifted=p.map(q=>{const a=q.slice();a[1]+=20;a[2]-=10;a[3]+=.3;a[4]-=.1;return a}),u=GPU.pack(shifted);
check("GPU normalization handles distant coordinates and bulk velocity",u.state.every((v,i)=>Math.abs(v-s.state[i])<1e-5*Math.max(1,Math.abs(s.state[i]))));
check("GPU shader includes all SPH integration stages",["density","acceleration","timestep","drift","kick","finish"].every(name=>GPU.SHADER.includes("fn "+name+"(")));
}
console.log(count+" total regression tests");

{
const S=require("./sph-world.js"),f=new Fluid.Fluid(),R=4e-5,m=3e-6,d=6*R;f.add({m,r:R,x:0,y:0,vx:0,vy:0},32,.32,null,true);f.add({m:m*.03,r:R*.31,x:d,y:0,vx:0,vy:0},32,.25,null,true);const q=S.circular(f.p.slice(0,32),f.p.slice(32));for(let i=32;i<64;i++)f.p[i][4]=q.speed;
const E=f.energy(),L=f.momentum().L,T=2*Math.PI*d/q.speed;
let time=0,k=0,min=Infinity,max=0;
function center(p){let m=0,x=0,y=0;for(const a of p){m+=a[0];x+=a[0]*a[1];y+=a[0]*a[2]}return [x/m,y/m]}
while(time<2*T&&k<100000){const dt=f.limit([],Math.min(2*T-time,T/500));f.kick([],dt/2);f.drift(dt);f.kick([],dt/2);time+=dt;k++;if(k%50===0){const a=center(f.p.slice(0,32)),b=center(f.p.slice(32)),r=Math.hypot(a[0]-b[0],a[1]-b[1])/d;min=Math.min(min,r);max=Math.max(max,r)}}
const drift=Math.abs((f.energy()-E)/E),angular=Math.abs((f.momentum().L-L)/L);
console.log("Two full SPH orbits",JSON.stringify({orbits:time/T,steps:k,min,max,drift,angular}));
check("Detached SPH satellite remains stable for two full revolutions",time/T>1.999&&min>.98&&max<1.02&&f.clusters().filter(g=>g.bound).length===2);
check("Long orbital SPH energy and angular momentum remain bounded",drift<1e-4&&angular<1e-10);
const w=new S.World().reset("empty",128);w.add({mass:1,radius:6371,count:64,x:0,y:0,vx:0,vy:0,iron:.32,water:0});
w.add({mass:.01,radius:1737,count:32,x:8*R,y:0,vx:0,vy:0,iron:.02,water:0,orbit:true});
check("Circular placement uses current extended-body gravitational force",w.fluid.p.length===96&&w.fluid.p.slice(64).every(p=>p[4]>0));
let failed=false;try{w.add({mass:.01,radius:1737,count:32,x:1e-5,y:0,vx:0,vy:0,iron:.02,water:0,orbit:true})}catch{failed=true}
check("Circular placement inside contact or Roche limit rejected transactionally",failed&&w.fluid.p.length===96);
const g=new Fluid.Fluid();g.add({m,r:R,x:0,y:0,vx:0,vy:0},128,.32);const fit=g.balance();check("Discrete pressure optimization reduces initial acceleration residual substantially",fit.after<fit.before*.65);
for(const p of g.p){p[3]=-p[2];p[4]=p[1]}const c=g.geometry(0),lim=g.shearLimiter(c);check("Rigid rotation suppresses artificial viscosity without suppressing gravity",lim.every(x=>x<1e-10));for(const p of g.p){p[3]=-1000*p[1];p[4]=-1000*p[2]}check("Converging material retains shock viscosity",g.shearLimiter(c).every(x=>x>.95));
}
console.log(count+" total regression tests");

{
const S=require("./sph-world.js"),f=new Fluid.Fluid(),R=4e-5,m=3e-6,d=8*R,rnd=S.rng(4821);
f.add({m,r:R,x:0,y:0,vx:0,vy:0},96,.32,null,true,rnd,.35);
f.add({m:m*.03,r:R*.31,x:d,y:0,vx:0,vy:0},64,.25,null,true,rnd,.35);
const q=S.circular(f.p.slice(0,96),f.p.slice(96));for(let i=96;i<160;i++)f.p[i][4]=q.speed;
const E=f.energy(),L=f.momentum().L,T=2*Math.PI*d/q.speed;
let time=0,k=0,min=Infinity,max=0;
function center(p){let m=0,x=0,y=0;for(const a of p){m+=a[0];x+=a[0]*a[1];y+=a[0]*a[2]}return [x/m,y/m]}
while(time<T&&k<100000){const dt=f.step(Math.min(T-time,T/500));if(!(dt>0))break;time+=dt;k++;if(k%100===0){const a=center(f.p.slice(0,96)),b=center(f.p.slice(96)),r=Math.hypot(a[0]-b[0],a[1]-b[1])/d;min=Math.min(min,r);max=Math.max(max,r)}}
const drift=Math.abs((f.energy()-E)/E),angular=Math.abs((f.momentum().L-L)/L);
console.log("Seeded 160-particle full orbit",JSON.stringify({orbits:time/T,steps:k,min,max,drift,angular}));
check("Seeded 160-particle orbital regression retains two bound bodies",time/T>.999&&min>.99&&max<1.01&&f.clusters().filter(g=>g.bound).length===2);
check("Seeded 160-particle orbit conserves energy and angular momentum",drift<1e-4&&angular<1e-10);
}
console.log(count+" total regression tests");

{
const f=new Fluid.Fluid();f.add({m:3e-6,r:4e-5,x:0,y:0,vx:.001,vy:0},128,.32,null,true);for(let i=0;i<32;i++)f.p[i][5]=.001*f.p[i][8];
const e=f.energyComponents();check("SPH energy reservoirs sum to total energy",Math.abs(e.gravity+e.kinetic+e.thermal+e.compression-e.total)<1e-12*Math.abs(e.gravity)&&e.total===f.energy());
check("SPH energy reservoirs have physical signs",e.gravity<0&&e.kinetic>0&&e.thermal>0&&e.compression>=0);
}
console.log(count+" total regression tests");

{
const S=require("./sph-world.js"),Enc=require("./encounter.js"),q=Enc.setup({contactAngle:45,escapeRatio:1.05,spinHours:5,spinHours2:-10,count:65536});
check("Contact calibration and high resolution",Math.abs(q.predicted.angle-45)<1e-10&&Math.abs(q.predicted.escapeRatio-1.05)<1e-12&&q.n1+q.n2===65536&&q.a.matter.spin>0&&q.b.matter.spin<0);
const w=new S.World().reset("fluidimpact",128,{seed:1,variation:0}),m=w.metrics(),o=m.orbital;
check("Canonical impact mass and orbital census close",Math.abs(m.mass*332946-1)<1e-12&&Math.abs(o.planet+o.disk+o.escaped+o.unclassified-m.mass)<1e-18);
}
console.log(count+" total regression tests");
{
const S=require("./sph-world.js"),Enc=require("./encounter.js"),f=S.scene("fluidimpact",32768,{seed:12345,variation:.35}),m=f.mass(),p=f.momentum();
check("Maximum 32768-particle scenario builds valid transferable state",f.p.length===32768&&f.pack().byteLength===32768*80&&f.pack().every(Number.isFinite));
const dt=f.step(1e-6),q=f.momentum();
check("32768-particle SPH step preserves mass and linear momentum",dt>0&&f.pack().every(Number.isFinite)&&f.mass()===m&&Math.hypot(q.x-p.x,q.y-p.y)<1e-18);
const v=S.validate({version:3,t:0,fluid:f.snapshot()});
check("Maximum resolution save and restore validate",v.fluid.p.length===32768&&Enc.setup({count:32768}).n1+Enc.setup({count:32768}).n2===32768);
let rejected=false;try{Enc.setup({count:Fluid.MAX+1})}catch{rejected=true}check("Reject particle population beyond expanded capacity",rejected);
}
console.log(count+" total regression tests");

{
const Enc=require("./encounter.js"),D=require("./lunar-diagnostics.cjs"),S=require("./sph-world.js");
check("Read-only lunar diagnostic synthetic regressions",D.selfTest()==="6 synthetic checks passed");
const cases=[{}, {speed:9.5,offset:.75},{ratio:.105,speed:9.6,offset:.75}],expected=[23.369178553790828,44.765884596131016,44.926379249813486];
check("Historical impact reference and A/B contact angles reproduced",cases.every((q,i)=>Math.abs(Enc.setup(q).predicted.angle-expected[i])<1e-8));
check("Ambiguous, missing and impossible contact parameters rejected",[{contactAngle:45},{contactSpeed:10},{contactAngle:45,contactSpeed:0},{contactAngle:45,contactSpeed:10,escapeRatio:1},{contactAngle:89,escapeRatio:.45}].every(o=>{try{Enc.setup(o);return false}catch{return true}}));
const o={contactAngle:45,escapeRatio:1,spinHours:5,spinHours2:-10,count:128},q=Enc.setup(o),f=S.scene("fluidcustom",128,o);
function omega(ids){const c=D.center(f.p,ids);let I=0,L=0;for(const i of ids){const p=f.p[i],x=p[1]-c.x,y=p[2]-c.y;I+=p[0]*(x*x+y*y);L+=p[0]*(x*(p[4]-c.vy)-y*(p[3]-c.vx))}return L/I}
const a=Array.from({length:q.n1},(_,i)=>i),b=Array.from({length:q.n2},(_,i)=>q.n1+i);
check("Signed impact spin period is the actual discrete angular velocity",Math.abs(omega(a)-48*Math.PI/5)<1e-8&&Math.abs(omega(b)+48*Math.PI/10)<1e-8);
const p=[[1],[1]],obj={members:[0,1],safe:true,orbit:{period:8,j:1,phase:0}};let track=D.tracks([], [obj],p,0,1);
for(let i=1;i<=80;i++){const phase=i*Math.PI/4;track=D.tracks(track.tracks,[{...obj,orbit:{...obj.orbit,phase:Math.atan2(Math.sin(phase),Math.cos(phase))}}],p,i,track.nextId)}
check("Ten sampled synthetic revolutions recovered and long gaps reset phase",Math.abs(track.tracks[0].phaseOrbits-10)<1e-10&&D.tracks(track.tracks,[obj],p,90,track.nextId).tracks[0].phaseOrbits===0);
const before=JSON.stringify(f.snapshot()),diag=D.diagnostics(f,Fluid,require("./physics.js"));
check("Lunar diagnostics do not modify particles and close mass budget",JSON.stringify(f.snapshot())===before&&Math.abs(f.mass()-diag.planet-diag.disk-diag.escaped-diag.unclassified)<1e-18);
}
console.log(count+" total regression tests");

{
const {AggregateTracker,World}=require("./sph-world.js"),tracker=new AggregateTracker(),p=Array.from({length:8},()=>[1]),g=(members,x)=>({members,x,y:0,m:members.length,r:1});
let v=tracker.update(p,[g([0,1,2,3],0),g([4,5,6,7],10)],0),ids=v.map(q=>q.id);
v=tracker.update(p,[g([4,5,6,7],11),g([0,1,2,3],1)],1);
check("Aggregate identities survive mass ordering changes",v[0].id===ids[1]&&v[1].id===ids[0]&&v[0].trail.length===2);
v=tracker.update(p,[g([0,1,2,3,4,5,6,7],5)],2);
check("Aggregate merger starts at most one surviving trail",v.length===1&&v[0].trail.length>=1);
for(let i=3;i<400;i++)v=tracker.update(p,[g([0,1,2,3,4,5,6,7],i)],i);
check("Aggregate trajectory memory bounded at 256 points",v[0].trail.length===256);
tracker.clear();v=tracker.update(p,[g([0,1,2,3],0)],0);
check("Aggregate reset removes old trails and identities",v[0].trail.length===1&&!ids.includes(v[0].id));
const w=new World().reset("fluidimpact",128),before=JSON.stringify(w.snapshot()),groups=w.metrics().groups;
check("World exposes trails without altering physical state or saving display history",groups.length>0&&groups.every(q=>q.id>0&&q.trail.length===1&&!q.members)&&before===JSON.stringify(w.snapshot()));
w.advance(10,4);const after=w.metrics().groups;
check("Aggregate trajectory diagnostics keep finite world positions",after.every(q=>q.trail.every(p=>p.length===3&&p.every(Number.isFinite))));
w.reset("fluidimpact",128);
check("Scene reset starts fresh aggregate trajectories",w.metrics().groups.every(q=>q.trail.length===1));
}
console.log(count+" total regression tests");

{
const Motion=require("./sph-render.js"),m=new Motion(),g=(x,r,id=1)=>({id,x,y:0,r});
const a=m.update([g(0,2)],0),b=m.update([g(10,4)],100),mid=m.update([g(10,4)],180),end=m.update([g(10,4)],260);
check("Aggregate marker centers and radii ease to the measured values",!a.active&&b.markers[0].x===0&&mid.markers[0].x===5&&mid.markers[0].r===3&&!end.active&&end.markers[0].x===10);
m.update([g(20,8)],300);const next=m.update([g(30,10)],380);
check("Aggregate markers retarget without position or radius jumps",next.markers[0].x===15&&next.markers[0].r===6);
m.clear();check("Marker reset immediately displays the new scene",m.update([g(99,1)],400).markers[0].x===99);
m.update([g(99,1),g(2,3,2)],401);m.update([g(2,3,2)],402);
check("Disappearing aggregate markers leave no obsolete animation state",!m.states.has(1));
}
console.log(count+" total regression tests");

{
const {orbitEllipse}=require("./sph-render.js"),host={x:0,y:0,vx:0,vy:0,m:1,r:.01,bound:true},g={x:1,y:0,vx:0,vy:1,m:0,r:.01,bound:true};
const a=orbitEllipse(g,host,1),b=orbitEllipse({...g,vy:Math.sqrt(1.5)},host,1);
check("Circular osculating orbit geometry",Math.abs(a.a-1)<1e-12&&a.e<1e-12);
check("Eccentric orbit has correct focus and semi-major axis",Math.abs(b.a-2)<1e-12&&Math.abs(b.e-.5)<1e-12&&Math.abs(b.x+1)<1e-12);
check("Unbound or radial motion has no closed ellipse",orbitEllipse({...g,vy:2},host,1)===null&&orbitEllipse({...g,vy:0},host,1)===null);
check("Orbit visualization flags a predicted contact",orbitEllipse({...g,vy:.1},host,1).collision===true);
}
console.log(count+" total regression tests");

{
const Grid=require("./gravity-grid.js"),P=require("./physics.js"),cam={x:0,y:0,s:1e6,angle:0},p=new Float64Array([3e-6,0,0,0,0,0,1e-6,1,1,1,2e-6,.00005,-.00005,0,0,0,1e-6,1,1,1]);
const src=Grid.sources(p,cam,800,600,12,true);
check("Continuous gravity grid deposition preserves total mass",Math.abs(src.reduce((s,q)=>s+q.m,0)-5e-6)<1e-18);
const dense=[{m:10,x:400,y:300,soft2:4},{m:3,x:430,y:315,soft2:4}];
let max=0,shift=0;for(let x=360;x<=450;x+=3)for(let y=260;y<=350;y+=3){const a=Grid.warp(x,y,dense,1e6,50,2);shift=Math.max(shift,Math.hypot(a[0]-x,a[1]-y));for(const [dx,dy] of [[.1,0],[0,.1],[.1,.1]]){const b=Grid.warp(x+dx,y+dy,dense,1e6,50,2),ratio=Math.hypot(b[0]-a[0]-dx,b[1]-a[1]-dy)/Math.hypot(dx,dy);max=Math.max(max,ratio)}}
check("Strong gravity grid displacement is contractive and cannot locally fold",max<.76&&shift>1);
const mesh=Grid.mesh(p,cam,800,600,2),a=Grid.mesh(p,cam,800,600,0);
const firstHorizontal=a.lines.findIndex(l=>l[0]!==l[2]);let shared=0,intersectionError=0;
for(let i=0;i<firstHorizontal;i++)for(let j=firstHorizontal;j<a.lines.length;j++){const v=a.lines[i],h=a.lines[j],ix=Math.round((h[1]-v[1])/(v[3]-v[1])),iy=Math.round((v[0]-h[0])/(h[2]-h[0]));if(ix<0||iy<0||ix*2>=v.length||iy*2>=h.length)continue;if(Math.hypot(v[2*ix]-h[2*iy],v[2*ix+1]-h[2*iy+1])<.001){shared++;intersectionError=Math.max(intersectionError,Math.hypot(mesh.lines[i][2*ix]-mesh.lines[j][2*iy],mesh.lines[i][2*ix+1]-mesh.lines[j][2*iy+1]))}}
check("Grid contains shared sampled intersections",shared>0&&intersectionError<.002);
const {OverlayMotion}=require("./sph-render.js"),s=new OverlayMotion(75),ent=(x,r,angle)=>[{id:1,target:[x,r,angle],tolerance:[1e-8,1e-8,1e-8],angleIndex:2}];
s.update(ent(0,1,Math.PI-.01),0);const b=s.update(ent(10,4,.01),100),mid=s.update(ent(10,4,.01),175),ret=s.update(ent(20,8,.01),175),end=s.update(ent(20,8,.01),675);
check("Overlay positions and dimensions move progressively",b.values[0][0]===0&&mid.values[0][0]>0&&mid.values[0][0]<10&&mid.values[0][1]>1&&mid.values[0][1]<4);
check("Retargeting preserves continuous overlay positions",ret.values[0][0]===mid.values[0][0]&&ret.values[0][1]===mid.values[0][1]);
check("Ellipse orientation interpolates over the shortest axis-equivalent angle",Math.abs(mid.values[0][2]-Math.PI)<.03);
check("Damped overlay converges to new dimensions and positions",Math.abs(end.values[0][0]-20)<.2&&Math.abs(end.values[0][1]-8)<.2);
s.clear();check("Overlay reset discards stale geometry",s.update(ent(99,2,0),700).values[0][0]===99);
}
console.log(count+" total regression tests");

{
const P=require("./physics.js"),F=require("./fluid.js"),S=require("./sph-world.js"),Session=require("./sph-session.js"),GPU=require("./sph-gpu.js"),Grid=require("./gravity-grid.js"),R=require("./sph-render.js");
const handle=Session(S,F,()=>0);let r=handle({id:1,type:"scene",scene:"fluidbinary",count:128}),g=r.diagnostics.groups[0],w=handle.world,f=w.fluid;const indices=Array.from(w.aggregateTracker.owner).flatMap((q,i)=>q===0?[i]:[]),first=indices[0],orig=indices.map(i=>f.p[i].slice()),mass=f.mass(),ratio=1.5;
r=handle({id:2,type:"editAggregate",body:{id:g.id,mass:g.m*332946*ratio,vx:3,vy:-2}});
const edited=r.diagnostics.groups.find(q=>q.id===g.id);check("Aggregate mass and COM velocity edit",!!edited&&Math.abs(edited.m/g.m-ratio)<1e-12&&Math.abs(edited.vx*P.AU/P.DAY/1000-3)<1e-10&&Math.abs(edited.vy*P.AU/P.DAY/1000+2)<1e-10);
check("External mass delta and internal relative velocities preserved",Math.abs(f.mass()-mass-(ratio-1)*g.m)<1e-18&&indices.every((i,k)=>Math.abs((f.p[i][3]-f.p[first][3])-(orig[k][3]-orig[0][3]))<1e-14&&f.p[i][9]===orig[k][9]));
check("External edit rebases energy",Math.abs(r.diagnostics.drift)<1e-12&&Number.isFinite(r.edit.energyInjected));
const before=JSON.stringify(f.snapshot());try{handle({id:3,type:"editAggregate",body:{id:g.id,mass:-1}})}catch(e){}check("Invalid aggregate edit is non-mutating",JSON.stringify(f.snapshot())===before);
r=handle({id:4,type:"editAggregate",body:{id:g.id,x:100000,y:200000}});const moved=r.diagnostics.groups.find(q=>q.id===g.id);check("Position edit resets actual trail",moved&&Math.abs(moved.x*P.AU/1000-100000)<1e-6&&Math.abs(moved.y*P.AU/1000-200000)<1e-6&&moved.trail.length===1);
const step=handle({id:5,type:"advance",seconds:1,budget:2});check("Kinematics changes between expensive diagnostics",step.diagnostics===r.diagnostics&&step.kinematics.some(q=>q.id===g.id&&q.x!==moved.x));
check("Thermal response differentiated by composition",F.thermalCoeff(0)>F.thermalCoeff(1)&&F.thermalCoeff(1)>F.thermalCoeff(2)&&F.thermalSound2([0,0,0,0,0,1,0,0,0,0])>F.thermalSound2([0,0,0,0,0,1,0,0,0,2]));
const pack=GPU.pack(f.p);check("GPU receives identical material parameters",f.p.every((q,i)=>Math.abs(pack.state[i*10+9]-F.thermalCoeff(q[9]))<1e-7));
const orbit=S.scene("fluidbinary",128,{seed:0,variation:0}),initial=orbit.momentum();const dt=orbit.step(.0001);check("Full-acceleration integration remains finite",dt>0&&orbit.p.every(p=>p.every(Number.isFinite))&&Math.hypot(orbit.momentum().x-initial.x,orbit.momentum().y-initial.y)<1e-18);
const d=new S.World().reset("fluidmoon",256,{seed:0,variation:0}),beforeM=d.fluid.mass(),beforeP=d.fluid.momentum(),rr=d.refine(),afterP=d.fluid.momentum();check("Manual orbital refinement conserves mass and momentum",rr.added>0&&rr.orbitalAdded>0&&Math.abs(d.fluid.mass()-beforeM)<1e-18&&Math.hypot(afterP.x-beforeP.x,afterP.y-beforeP.y)<1e-19&&Math.abs(afterP.L-beforeP.L)<1e-21);
const mesh=Grid.mesh(new Float64Array([3e-6,0,0,0,0,0,1e-6,1,1,1]),{x:0,y:0,s:1e6,angle:0},800,600,2);check("Grid intersection reuse reduces field evaluations",mesh.evaluations<mesh.lines.reduce((a,l)=>a+l.length/2,0));
const gs=new S.World().reset("fluidimpact",1024,{seed:0,variation:0}).metrics().groups;const host=gs.find(g=>g.bound)||gs[0],conics=gs.filter(g=>g!==host).map(g=>R.orbitConic(g,host,P.G)).filter(Boolean);check("Actual Theia scenario has a visible open conic",conics.some(e=>!e.closed&&R.conicPoints(e,10*e.r).length>20));
const ss=[{m:3e-6,x:400,y:300,soft2:4}];const offsets=[0,.5,1,2].map(strength=>450-Grid.warp(450,300,ss,1e6,50,strength)[0]);check("Visible monotonic grid deformation slider",offsets[0]===0&&offsets[1]>2&&offsets[1]<offsets[2]&&offsets[2]<offsets[3]);
}
console.log(count+" total regression tests");

{
const Grid=require("./gravity-grid.js"),{reprojectGrid}=require("./sph-render.js");
const one=[{m:3e-6,x:400,y:300,soft2:4}],offsets=[0,.5,1,2].map(s=>450-Grid.warp(450,300,one,1e6,50,s)[0]);
check("Two-scale warp has visible monotonic strength",offsets[0]===0&&offsets[1]>5&&offsets[1]<offsets[2]&&offsets[2]<offsets[3]);
const sym=[{m:3e-6,x:350,y:300,soft2:4},{m:3e-6,x:450,y:300,soft2:4}],center=Grid.warp(400,300,sym,1e6,50,2);
check("Equal opposing masses do not distort their midpoint",center[0]===400&&center[1]===300);
const dense=Array.from({length:18},(_,i)=>({m:10**(-6+i%4),x:400+90*Math.cos(i*2.399963),y:300+90*Math.sin(i*2.399963),soft2:4+i*20}));
let max=0,reverseError=0;for(let x=250;x<=550;x+=7)for(let y=150;y<=450;y+=7){const a=Grid.warp(x,y,dense,1e6,50,2),r=Grid.warp(x,y,dense.slice().reverse(),1e6,50,2);reverseError=Math.max(reverseError,Math.hypot(a[0]-r[0],a[1]-r[1]));for(const [dx,dy] of [[.1,0],[0,.1],[.1,.1]]){const b=Grid.warp(x+dx,y+dy,dense,1e6,50,2);max=Math.max(max,Math.hypot(b[0]-a[0]-dx,b[1]-a[1]-dy)/Math.hypot(dx,dy))}}
check("Grid deformation independent of mass-cell traversal order",reverseError<1e-10);
check("Crowded two-scale warp remains nonfolding",max<.73);
const w=800,h=600,ws=.00005,cam={x:0,y:0,s:1e6,angle:0},view={x:.000023,y:-.000031,s:1.1e6,angle:.2},p=new Float64Array([3e-6,0,0,0,0,0,1e-6,1,1,1,2e-6,.00005,-.00005,0,0,0,1e-6,1,1,1]);
const k=[w,h,cam.s,cam.x,cam.y,cam.angle,0,false],k2=[w,h,view.s,view.x,view.y,view.angle,0,false],g=Grid.mesh(p,cam,w,h,0,false,ws),g2=Grid.mesh(p,view,w,h,0,false,ws);
check("Flat world lattice reprojects through camera rotation and zoom",reprojectGrid({...g,key:k},g2,k2,1)===null);
const warped=Grid.mesh(p,cam,w,h,1,false,ws),bent=Grid.mesh(p,view,w,h,2,false,ws),from=reprojectGrid({...warped,key:k},bent,k2,1);
let maxShared=0;const sub=bent.lattice.sub;for(let i=0;i<bent.verticalCount;i++)for(let j=0;j<bent.lines.length-bent.verticalCount;j++){const v=from[i],h=from[bent.verticalCount+j];maxShared=Math.max(maxShared,Math.hypot(v[2*j*sub]-h[2*i*sub],v[2*j*sub+1]-h[2*i*sub+1]))}
check("Interpolated rotated mesh shares every grid intersection",from.every(l=>l.every(Number.isFinite))&&maxShared<.001);
check("Camera rotation does not allocate an oversized grid",g2.evaluations<g.evaluations*1.5);
}
console.log(count+" total regression tests");

{
const P=require("./physics.js"),F=require("./fluid.js"),S=require("./sph-world.js"),Session=require("./sph-session.js"),GPU=require("./sph-gpu.js");
const m=3e-6,f=new F.Fluid(),mix=Object.fromEntries(F.materials.map(q=>[q.key,1/F.materials.length]));f.add({m,r:4e-5,x:0,y:0,vx:0,vy:0},256,.32,mix,true);
const mass=F.materials.map((_,k)=>f.p.filter(p=>p[9]===k).reduce((s,p)=>s+p[0],0));
check("All material mass fractions conserved",mass.every(q=>Math.abs(q-m/F.materials.length)<1e-18)&&Math.abs(f.mass()-m)<1e-18);
check("New material IDs survive save/restore",JSON.stringify(F.validate(f.snapshot()))===JSON.stringify(f.snapshot()));
check("Legacy material IDs stable",F.materials.slice(0,3).map(q=>q.key).join(",")==="iron,rock,water");
const pack=GPU.pack(f.p);check("GPU coefficients match all material types",f.p.every((q,i)=>Math.abs(pack.state[i*10+9]-F.thermalCoeff(q[9]))<1e-7));
const groups=f.clusters(true,true);check("Composition census is finite and closed",groups.every(g=>g.materials.length===F.materials.length&&Math.abs(g.materials.reduce((a,b)=>a+b,0)-g.m)<1e-18));
const before=f.momentum();const dt=f.step(1e-5);check("Mixed matter dynamics finite with conserved momentum",dt>0&&f.p.every(q=>q.every(Number.isFinite))&&Math.hypot(f.momentum().x-before.x,f.momentum().y-before.y)<1e-18);
const handle=Session(S,F,()=>0);handle({id:1,type:"scene",scene:"empty",count:128});const r=handle({id:2,type:"add",body:{mass:.1,radius:1000,count:128,x:0,y:0,vx:0,vy:0,composition:{iron:.75,nickel:.25}}});
check("New metal preset placement",r.diagnostics.groups[0].materials[3]>0&&Math.abs(r.diagnostics.mass*332946-.1)<1e-12);
let rejected=false;try{handle({id:3,type:"add",body:{mass:.1,radius:1000,count:128,x:0,y:0,vx:0,vy:0,composition:{nickel:.8}}})}catch(e){rejected=true}check("Invalid mix rejected",rejected);
}
console.log(count+" total regression tests");

{
const P=require("./physics.js"),F=require("./fluid.js"),S=require("./sph-world.js"),GPU=require("./sph-gpu.js");
const f=S.scene("fluidsulfide",256),inv=F.chemistryInventory(f.p),m=f.mass(),E=f.energy(),p=f.momentum(),r=F.react(f),after=F.chemistryInventory(f.p),q=f.momentum();
check("Both chemical reactions produce compounds",r.events>0&&r.products.every(x=>x>0));
check("Reaction mass conserved",Math.abs(f.mass()-m)<1e-20);
check("Fe Ni S elemental masses conserved",Object.keys(inv.elements).every(k=>Math.abs(inv.elements[k]-after.elements[k])<1e-20));
check("Reaction linear and angular momentum conserved",Math.hypot(q.x-p.x,q.y-p.y)<1e-20&&Math.abs(q.L-p.L)<1e-23);
check("Reaction energy source accounted",Math.abs(f.energy()-E-r.heat)<1e-23);
const cold=S.scene("fluidsulfide",128);cold.p.forEach(q=>q[5]=0);check("Cold contact does not react",F.react(cold).events===0);
const w=new S.World().reset("fluidsulfide",256);for(let i=0;i<4;i++)w.advance(30,8);check("Active scenario produces both compounds",w.chemistry.events>0&&w.chemistry.products.every(x=>x>0));
const saved=w.snapshot(),restored=new S.World().restore(saved);check("Chemistry persisted",JSON.stringify(saved.chemistry)===JSON.stringify(restored.snapshot().chemistry));check("Saved product material IDs preserved",restored.fluid.p.some(p=>p[9]===7)&&restored.fluid.p.some(p=>p[9]===8));
const disabled=new S.World().reset("fluidsulfide",128);disabled.setChemistry(false);disabled.advance(30,8);check("Chemistry off honored",disabled.chemistry.events===0);
const pack=GPU.pack(f.p);check("GPU supports product parameters",f.p.every((q,i)=>Math.abs(pack.state[i*10+9]-F.thermalCoeff(q[9]))<1e-7));
const unequal=new F.Fluid(),warm=1e6/(P.AU/P.DAY)**2;unequal.p=[[1e-14,-1e-7,0,1e-5,0,warm,1e-6,1,1e-5,0],[1e-14,1e-7,0,-1e-5,0,warm,1e-6,1,1e-5,5]];const rho=unequal.density();unequal.p.forEach((p,i)=>p[7]=rho[i]);const inv0=F.chemistryInventory(unequal.p),e0=unequal.energy(),p0=unequal.momentum(),rx=F.react(unequal),inv1=F.chemistryInventory(unequal.p),p1=unequal.momentum();
check("Unequal packet reaction preserves residual and elements",rx.events===1&&unequal.p.length===3&&unequal.p.some(p=>p[9]===5)&&Object.keys(inv0.elements).every(k=>Math.abs(inv0.elements[k]-inv1.elements[k])<1e-25)&&Math.abs(unequal.energy()-e0-rx.heat)<1e-30&&Math.hypot(p1.x-p0.x,p1.y-p0.y)<1e-25&&Math.abs(p1.L-p0.L)<1e-30);

}
console.log(count+" total regression tests");

{
// Exercise hot-loop coefficient cache with mixed materials and nonzero thermal energy.
const F=require("./fluid.js"),S=require("./sph-world.js"),f=S.scene("fluidsulfide",256);
const c=f.geometry(0),sound=Float64Array.from(f.p,q=>Math.sqrt(q[8]+F.thermalSound2(q))),a=f.shearLimiter(c),b=f.shearLimiter(c,new Float64Array(sound),sound);
check("Precomputed sound reproduces shear limiter exactly",a.every((v,i)=>Object.is(v,b[i])));
const g=f.forces([],0);check("Mixed hot material forces are finite",[g.ax,g.ay,g.du].every(q=>q.every(Number.isFinite)));
const G=require("./sph-gpu.js");check("GPU compact cell pass is present",G.SHADER.includes("fn activeCoarse()")&&G.SHADER.includes("links[base+1u+k]"));
}
console.log(count+" total regression tests including optimization tests");

{
// No reaction may occur when only one reactant family is thermally eligible.
const F=require("./fluid.js"),S=require("./sph-world.js");
for(const coldType of ["metal","sulfur"]){
 const f=S.scene("fluidsulfide",256);
 for(const q of f.p)if(coldType==="metal"?q[9]===0||q[9]===3:q[9]===5)q[5]=0;
 const before=JSON.stringify(f.snapshot()),r=F.react(f);
 check("Chemistry skips inactive "+coldType+" without mutation",r.events===0&&!r.rejected&&JSON.stringify(f.snapshot())===before);
}
}

{
// Scratch buffers must handle growing/shrinking states and never alias public outputs.
const F=require("./fluid.js"),S=require("./sph-world.js"),f=new F.Fluid();
for(const n of [512,128,256]){
 const state=S.scene("fluidimpact",n).snapshot(),fresh=new F.Fluid();fresh.restore(state);f.restore(state);
 const old=f.forces(),copy=Array.from(old.ax);
 for(let i=0;i<3;i++){const a=f.step(1e-4),b=fresh.step(1e-4);check("Reused scratch exact after resize "+n+"/"+i,a===b&&JSON.stringify(f.snapshot())===JSON.stringify(fresh.snapshot()))}
 check("Public force result is not scratch "+n,old.ax.every((v,i)=>Object.is(v,copy[i])));
}
}

{
// The visual acceleration must preserve the complete mesh, not merely the shape.
const Grid=require("./gravity-grid.js");let seed=7;const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
const p=new Float64Array(1024*10);for(let i=0;i<1024;i++){p[i*10]=3e-6/1024;p[i*10+1]=(rand()-.5)*.004;p[i*10+2]=(rand()-.5)*.004;p[i*10+6]=1e-6+rand()*1e-5}
for(const angle of [0,.5,1.3])for(const scale of [2e5,1e6,5e6])for(const eco of [false,true]){const cam={x:.0001,y:-.0002,s:scale,angle},a=Grid.mesh(p,cam,800,600,2,eco,0,false),b=Grid.mesh(p,cam,800,600,2,eco);check("Indexed visual warp exact "+angle+"/"+scale+"/"+eco,a.lines.length===b.lines.length&&a.lines.every((l,j)=>l.length===b.lines[j].length&&l.every((v,i)=>Object.is(v,b.lines[j][i]))))}
}

{
// Pair indices are exact integers; keep all geometry and kernel values Float64.
const F=require("./fluid.js"),S=require("./sph-world.js");
const f=S.scene("fluidmoon",512),c=f.geometry(.45);
check("Compact pair cache stores integer IDs and Float64 geometry",c.indices instanceof Uint32Array&&c.neighbours instanceof Float64Array&&c.indices.length===c.count*2&&c.neighbours.length===c.count*4);
check("Compact pair storage consumes exactly 40 bytes per allocated pair",f.geometryIds.byteLength+f.geometryBuffer.byteLength===f.geometryBuffer.length/4*40);
let exact=true;for(let i=0;i<c.count;i++){const a=f.p[c.indices[i*2]],b=f.p[c.indices[i*2+1]],k=i*4,dx=a[1]-b[1],dy=a[2]-b[2];if(c.neighbours[k]!==dx||c.neighbours[k+1]!==dy||c.neighbours[k+2]!==Math.sqrt(dx*dx+dy*dy)||c.neighbours[k+3]!==.5*(a[6]+b[6]))exact=false}
check("Compact cache preserves pair geometry exactly",exact);
const ids=f.geometryIds;f.drift(1e-8);f.geometry(.45);check("Compact ID storage reused after drift",f.geometryIds===ids);
const dense=new F.Fluid();for(let i=0;i<800;i++)dense.p.push([1e-12,i*1e-12,0,0,0,0,1e-4,1,1e-5,1]);
const d=dense.geometry(.45);check("Compact cache overflow retains all pairs via fallback",d.count===800*799/2&&d.neighbours===null&&d.indices===null&&dense.forces([], .45).ax.every(Number.isFinite));
}

{
// Gravity columns are refreshed on drift and reused across theta changes.
const F=require("./fluid.js"),S=require("./sph-world.js"),f=S.scene("fluidimpact",512);
const c=f.geometry(.45),cols=c.columns,buf=cols.x.buffer;
check("Gravity SoA columns store exact particle attributes",f.p.every((q,i)=>cols.m[i]===q[0]&&cols.x[i]===q[1]&&cols.y[i]===q[2]&&cols.h[i]===q[6]));
check("Gravity theta switch reuses columns",f.geometry(0).columns===cols);
f.drift(1e-6);const next=f.geometry(.45).columns;
check("Gravity SoA storage reused and refreshed after drift",next.x.buffer===buf&&f.p.every((q,i)=>next.x[i]===q[1]&&next.y[i]===q[2]));
const fresh=new F.Fluid();fresh.restore(f.snapshot());const a=f.forces([],0),b=fresh.forces([],0);
check("Gravity column refresh matches fresh state exactly",a.ax.every((v,i)=>Object.is(v,b.ax[i])&&Object.is(a.ay[i],b.ay[i])));
}

{
// The stable spatial partition must preserve every ID, original order within
// leaves, and the original quadrant order, while sharing one backing buffer.
const F=require("./fluid.js"),S=require("./sph-world.js");
for(const scene of ["fluidimpact","fluidmoon","fluidtide"]){
 const f=S.scene(scene,257),root=f.geometry(.45).root,leaves=[];
 function walk(a){if(a.ids)leaves.push(a.ids);else for(const b of a.kids)walk(b)}
 walk(root);const ids=leaves.flatMap(a=>Array.from(a));
 check("Spatial leaves share contiguous typed storage "+scene,leaves.every(a=>a instanceof Uint32Array&&a.buffer===leaves[0].buffer)&&leaves[0].buffer.byteLength===f.p.length*4);
 check("Spatial partition contains each particle exactly once "+scene,ids.length===f.p.length&&new Set(ids).size===f.p.length&&ids.every(i=>i<f.p.length));
 check("Spatial leaf ordering remains stable "+scene,leaves.every(a=>a.every((v,i)=>!i||a[i-1]<v)));
 const before=f.momentum();f.step(1e-4);const after=f.momentum();
 check("Partitioned tree preserves finite dynamics and momentum "+scene,f.p.every(q=>q.every(Number.isFinite))&&Math.hypot(after.x-before.x,after.y-before.y)<1e-18);
}
}

{
// Flat arena topology and geometry: every child stays within its parent.
const F=require("./fluid.js"),S=require("./sph-world.js");
for(const scene of ["fluidimpact","fluidmoon","fluidtide"]){
 const f=S.scene(scene,1024),root=f.geometry(.45).root,{data,ranges,children,degree,used}=root;
 check("Flat spatial nodes use Float64 and integer topology "+scene,data instanceof Float64Array&&ranges instanceof Uint32Array&&children instanceof Int32Array&&degree instanceof Uint8Array);
 let valid=true;for(let i=0;i<used;i++){if(degree[i]>4||ranges[i*2]>=ranges[i*2+1])valid=false;let begin=ranges[i*2];for(let j=0;j<degree[i];j++){const c=children[i*4+j];if(c<=i||c>=used||ranges[c*2]!==begin||ranges[c*2+1]>ranges[i*2+1])valid=false;begin=ranges[c*2+1]}if(degree[i]&&begin!==ranges[i*2+1])valid=false}
 check("Flat spatial topology partitions parent ranges "+scene,valid);
 const a=f.forces([],0),b=f.forces([], .45),c=f.forces([],0);check("Flat gravity exact theta replay "+scene,a.ax.every((v,i)=>Object.is(v,c.ax[i])&&Object.is(a.ay[i],c.ay[i]))&&b.ax.every(Number.isFinite));
}
}

{
// Reusable tree arena must refresh topology, bounds and force accumulators.
const F=require("./fluid.js"),S=require("./sph-world.js"),f=S.scene("fluidmoon",512);
const a=f.geometry(.45).root;f.drift(1e-8);const b=f.geometry(.45).root;
check("Spatial node arena reused across drift",a.data.buffer===b.data.buffer&&a.particleIds.buffer===b.particleIds.buffer);
for(const n of [1024,128,257,1024]){
 const state=S.scene("fluidimpact",n).snapshot(),fresh=new F.Fluid();fresh.restore(state);f.restore(state);
 for(let k=0;k<2;k++){const a=f.step(1e-4),b=fresh.step(1e-4);check("Reused tree after population resize "+n+"/"+k,a===b&&JSON.stringify(f.snapshot())===JSON.stringify(fresh.snapshot()))}
}
}

{
// Compare compiled hydrodynamics to the JS loop: shock, warm mixed material,
// moving geometry and resize. Forced modes must actually execute the kernels.
const F=require("./fluid.js"),S=require("./sph-world.js");
for(const scene of ["fluidimpact","fluidsulfide","fluidmoon"])for(const n of [128,257,1024]){
 const state=S.scene(scene,n,{seed:7,variation:.35}).snapshot(),a=new F.Fluid().setHydroMode("js"),b=new F.Fluid().setHydroMode("wasm"),s=new F.Fluid().setHydroMode("scalar");
 a.restore(state);b.restore(state);s.restore(state);
 for(let j=0;j<3;j++){const dt=a.step(1e-4),db=b.step(1e-4),ds=s.step(1e-4);
  check("WASM SIMD and scalar reproduce JS "+scene+"/"+n+"/"+j,dt===db&&dt===ds&&JSON.stringify(a.snapshot())===JSON.stringify(b.snapshot())&&JSON.stringify(a.snapshot())===JSON.stringify(s.snapshot())&&b.hydroBackend==="wasm-simd"&&s.hydroBackend==="wasm-scalar");
 }
}
const a=new F.Fluid().setHydroMode("js"),b=new F.Fluid().setHydroMode("wasm");
for(const n of [512,128,1024,257]){const state=S.scene("fluidimpact",n).snapshot();a.restore(state);b.restore(state);
 check("WASM memory refresh after resize "+n,a.step(1e-4)===b.step(1e-4)&&JSON.stringify(a.snapshot())===JSON.stringify(b.snapshot())&&b.hydroBackend==="wasm-simd");
}
// Public force arrays must never alias the internal step buffers.
const f=S.scene("fluidimpact",512).setHydroMode("js"),g=new F.Fluid().setHydroMode("js");g.restore(f.snapshot());
const old=f.forces(),copy=Array.from(old.ax);
for(let k=0;k<4;k++){const dt=f.step(1e-4),dg=g.limit([],1e-4);g.kick([],dg/2);g.drift(dg);g.kick([],dg/2);check("Internal step workspace reproduces independent public kicks "+k,dt===dg&&JSON.stringify(f.snapshot())===JSON.stringify(g.snapshot()))}
check("Internal step workspace preserves public arrays",old.ax.every((v,i)=>Object.is(v,copy[i])));
}

{
// Visual interpolation must never modify a physical snapshot, extrapolate
// beyond an accepted position, or blend incompatible particle populations.
const {ParticleMotion}=require("./sph-render.js"),state=(x,y,m=1,h=.1,mat=0)=>new Float64Array([m,x,y,0,0,0,h,1,1,mat]);
const a=state(0,0),b=state(10,20),c=state(20,40),m=new ParticleMotion();
m.push(a,a,0,false);m.push(a,b,50,true);let q=m.sample(70,b);
check("Particle interpolation reaches midpoint without extrapolation",q.alpha===.5&&q.from[0]===0&&q.from[1]===0);
m.push(b,c,70,true);q=m.sample(70,c);
check("Particle interpolation retargets from displayed position",q.alpha===0&&q.from[0]===5&&q.from[1]===10);
q=m.sample(90,c);check("Particle interpolation reaches exact accepted position",q.alpha===1&&q.from===null);
check("Particle interpolation rejects mass changes",!m.push(c,state(30,60,2),100,true));
check("Particle interpolation rejects smoothing-length changes",!m.push(c,state(30,60,1,.2),110,true));
check("Particle interpolation rejects material changes",!m.push(c,state(30,60,1,.1,1),120,true));
check("Particle interpolation rejects population changes",!m.push(c,new Float64Array(20),130,true));
m.push(a,b,150,true);m.clear();check("Pause snaps visual particles to physical state",m.sample(151,b).alpha===1);
check("Particle interpolation never modifies physical snapshots",a[1]===0&&b[1]===10&&c[1]===20);
}

{
// Reactions are scheduled on simulated-time boundaries, not Worker batches.
const F=require("./fluid.js"),S=require("./sph-world.js"),P=require("./physics.js");
function run(budget,n){const w=new S.World().reset("fluidsulfide",n,{seed:7,variation:.35}),times=[];w.fluid.setHydroMode("js");const react=w.react.bind(w);w.react=()=>{const before=w.chemistry.last,r=react();if(w.chemistry.last!==before)times.push(w.chemistry.last*P.DAY);return r};let iterations=0;while(w.t*P.DAY<120-1e-6&&iterations++<1000){const r=w.advance(120-w.t*P.DAY,budget);if(!r.steps)throw Error("stalled chemistry clock")}return {w,times}}
for(const n of [128,256,512]){
 const a=run(1,n),b=run(8,n),c=run(32,n);
 for(const q of [a,b,c])check("Chemistry exact nominal reaction boundaries "+n,q.times.length===4&&q.times.every((t,i)=>Math.abs(t-30*(i+1))<1e-8));
 check("Chemistry event count independent of batch budget "+n,a.w.chemistry.events>0&&a.w.chemistry.events===b.w.chemistry.events&&a.w.chemistry.events===c.w.chemistry.events);
 const eq=(x,y)=>x.length===y.length&&x.every((p,i)=>p.every((v,j)=>Math.abs(v-y[i][j])<=1e-10*Math.max(1e-30,Math.abs(v),Math.abs(y[i][j]))));
 check("Chemistry states independent of batch within roundoff "+n,eq(a.w.fluid.p,b.w.fluid.p)&&eq(a.w.fluid.p,c.w.fluid.p));
}
const w=new S.World().reset("fluidimpact",128);check("Disabled chemistry does not cap requested timestep",w.reactionHorizon(1)===1);
w.setChemistry(true);check("Enabled chemistry caps timestep at 30 physical seconds",Math.abs(w.reactionHorizon(1)*P.DAY-30)<1e-10);
}

{
// Compiled dual-tree gravity must reproduce the exact reference traversal,
// including node accumulators, softened near forces and far approximations.
const F=require("./fluid.js"),S=require("./sph-world.js");
for(const scene of ["fluidimpact","fluidsulfide","fluidmoon","fluidtide"])for(const n of [128,257,1024]){
 const state=S.scene(scene,n,{seed:7,variation:.35}).snapshot(),a=new F.Fluid().setHydroMode("js").setGravityMode("js"),b=new F.Fluid().setHydroMode("js").setGravityMode("wasm");
 a.restore(state);b.restore(state);
 for(let j=0;j<3;j++){
  for(const theta of [0,.45]){const x=a.geometry(theta),y=b.geometry(theta),u=x.grav.get(theta),v=y.grav.get(theta);
   check("WASM gravity exact forces, energy and node data "+scene+"/"+n+"/"+j+"/"+theta,JSON.stringify(u.stats)===JSON.stringify(v.stats)&&u.ax.every((q,i)=>Object.is(q,v.ax[i])&&Object.is(u.ay[i],v.ay[i]))&&x.root.data.subarray(0,x.root.used*12).every((q,i)=>Object.is(q,y.root.data[i]))&&b.gravityBackend==="wasm");
  }
  check("WASM gravity exact integration "+scene+"/"+n+"/"+j,a.step(1e-4)===b.step(1e-4)&&JSON.stringify(a.snapshot())===JSON.stringify(b.snapshot()));
 }
}
const a=new F.Fluid().setHydroMode("js").setGravityMode("js"),b=new F.Fluid().setHydroMode("js").setGravityMode("wasm");
for(const n of [512,128,1024,257]){const state=S.scene("fluidimpact",n).snapshot();a.restore(state);b.restore(state);
 check("WASM gravity refresh after population resize "+n,a.step(1e-4)===b.step(1e-4)&&JSON.stringify(a.snapshot())===JSON.stringify(b.snapshot())&&b.gravityBackend==="wasm");
}
}

{
// Individual support bounds tighten multiscale searches without changing
// the pair set, visit order, or numerical kernel inputs.
const F=require("./fluid.js");let seed=7;const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
for(const n of [256,1024,4096])for(const offset of [0,1e8]){
 const p=Array.from({length:n},(_,i)=>[1e-12,(rand()-.5)+offset,(rand()-.5)-offset,0,0,0,i%31===0?.1:.001,1,1e-5,1]),root=F.tree(p);
 for(const padding of [1,1.2,2]){
  const a=[],b=[],stats={},baseStats={};F.pairs(root,p,(...q)=>a.push(q),padding,{support:false,stats:baseStats});F.pairs(root,p,(...q)=>b.push(q),padding,{stats});
  check("Multiscale support exact pairs/order "+n+"/"+offset+"/"+padding,JSON.stringify(a)===JSON.stringify(b));
  check("Multiscale support never expands traversal "+n+"/"+offset+"/"+padding,stats.nodeVisits<=baseStats.nodeVisits&&(padding===2||stats.supportPrunes>0));
  if(n===4096&&offset===0)console.log("Multiscale traversal metrics",JSON.stringify({n,padding,pairs:a.length,oldVisits:baseStats.nodeVisits,newVisits:stats.nodeVisits,pruned:stats.supportPrunes}));
 }
}
}

{
// Reuse internal buffers without changing pair order or exposing mutable diagnostic data.
const F=require("./fluid.js"),S=require("./sph-world.js"),q=S.scene("fluidmoon",512);
q.geometry(.45);const original=q.clusters(true,true),saved=JSON.stringify(original),v=q.verletPool.ids,r=q.verletPool.ref,p=q.clusterPool.parent,k=q.clusterPool.rank;
q.verlet=null;q.cache=null;q.geometry(.45);const next=q.clusters(true,true);
check("Verlet reconstruction reuses storage",v===q.verletPool.ids&&r===q.verletPool.ref);
check("Cluster union-find reuses storage",p===q.clusterPool.parent&&k===q.clusterPool.rank);
check("Reused diagnostics preserve output exactly",saved===JSON.stringify(next)&&saved===JSON.stringify(original));
for(const n of [1024,128,512,1024]){
 const a=S.scene("fluidimpact",n),state=a.snapshot();q.restore(state);q.setGravityMode("js");q.setHydroMode("js");a.setGravityMode("js");a.setHydroMode("js");
 for(let i=0;i<2;i++){const x=a.step(1e-4),y=q.step(1e-4);check("Reused Verlet and cluster buffers after resize "+n+"/"+i,x===y&&JSON.stringify(a.snapshot())===JSON.stringify(q.snapshot())&&JSON.stringify(a.clusters(true,true))===JSON.stringify(q.clusters(true,true)))}
}
}

{
// Both compiled shear paths preserve the Balsara limiter and CFL signal bit-for-bit.
const F=require("./fluid.js"),S=require("./sph-world.js");
for(const scene of ["fluidimpact","fluidmoon","fluidtide","fluidsulfide"])for(const n of [128,257,1024]){
 const f=S.scene(scene,n,{seed:7,variation:.35}).setGravityMode("js").setHydroMode("js"),c=f.geometry(n<=256?0:.45),sound=Float64Array.from(f.p,q=>Math.sqrt(q[8]+F.thermalSound2(q))),a=sound.slice(),b=sound.slice();
 const x=f.shearLimiter(c,a,sound),x0=f.shearLimiter(c);
 f.setHydroMode("wasm");const y=f.shearLimiter(c,b,sound),y0=f.shearLimiter(c);
 check("Compiled shear and CFL signal exact "+scene+"/"+n,f.shearBackend==="wasm"&&x.every((v,i)=>Object.is(v,y[i])&&Object.is(x0[i],y0[i])&&Object.is(a[i],b[i])));
 const g=new F.Fluid().setGravityMode("js").setHydroMode("js");g.restore(f.snapshot());
 for(let j=0;j<3;j++){const dt=f.step(1e-4),dg=g.step(1e-4);check("Compiled shear full step exact "+scene+"/"+n+"/"+j,dt===dg&&f.shearBackend==="wasm"&&JSON.stringify(f.snapshot())===JSON.stringify(g.snapshot()))}
}
}

{
// Thermal cache occupies a separate region after reduction scratch.
const G=require("./sph-gpu.js");
check("GPU thermal cache has independent reference pipeline",G.SHADER.includes("fn accelerationReference(")&&G.SHADER.includes("fn thermalSlot(")&&G.SHADER.includes("links[thermalSlot(i)]"));
for(const n of [128,257,1024,65536]){const groups=Math.ceil(n/64),start=2*n+4097+groups,end=start+n,capacity=Math.min(65536,Math.max(64,2**Math.ceil(Math.log2(n)))),allocated=3*capacity+4097+Math.ceil(capacity/64);check("GPU thermal scratch fits capacity "+n,start>=2*n+4097+groups&&end<=allocated)}
}

{
const G=require("./sph-gpu.js");check("Resident geometry refresh stages remain present",G.SHADER.includes("fn refreshPressure(")&&G.SHADER.includes("fn shear(")&&G.SHADER.includes("fn density("));
}

{
// Compare contiguous Float64 tree construction to the original row path.
const F=require("./fluid.js"),S=require("./sph-world.js");
for(const scene of ["fluidimpact","fluidmoon","fluidtide","fluidsulfide"])for(const n of [128,257,1024]){
 const f=S.scene(scene,n,{seed:7,variation:.35}).setGravityMode("js").setHydroMode("js");
 for(let j=0;j<2;j++){
  const a=F.tree(f.p),b=F.tree(f.p,null,f.gravityColumns());
  const eq=["data","ranges","children","degree","particleIds"].every(k=>a[k].length===b[k].length&&a[k].every((v,i)=>Object.is(v,b[k][i])));
  check("SoA tree metadata matches row tree exactly "+scene+"/"+n+"/"+j,eq);f.step(1e-4);
 }
}
}

{
// Pair traversal uses contiguous positions and lengths without changing order.
const F=require("./fluid.js"),S=require("./sph-world.js");
for(const scene of ["fluidimpact","fluidmoon","fluidtide","fluidsulfide"])for(const n of [128,257,1024]){
 const f=S.scene(scene,n,{seed:7,variation:.35}),cols=f.gravityColumns(),root=F.tree(f.p,null,cols);
 for(const padding of [1,1.2,2]){
  const a=[],b=[];F.pairs(root,f.p,(...q)=>a.push(q),padding);F.pairs(root,f.p,(...q)=>b.push(q),padding,{columns:cols});
  check("SoA exact ordered neighbor traversal "+scene+"/"+n+"/"+padding,a.length===b.length&&a.every((q,i)=>q.every((v,j)=>Object.is(v,b[i][j]))));
 }
}
}

{
// Velocity columns must refresh even when the spatial cache remains valid.
const F=require("./fluid.js"),S=require("./sph-world.js");
for(const scene of ["fluidimpact","fluidmoon","fluidtide","fluidsulfide"]){
 const f=S.scene(scene,257,{seed:7,variation:.35}).setGravityMode("js").setHydroMode("js"),g=new F.Fluid().setGravityMode("js").setHydroMode("wasm");
 g.restore(f.snapshot());const v=f.velocityColumns(),buffer=v.vx.buffer,cache=f.geometry(.45);
 for(let i=0;i<3;i++){f.kick([],1e-8);g.kick([],1e-8);const next=f.velocityColumns(),a=f.forces(),b=g.forces();
 check("Dynamic SoA refreshes velocities without rebuilding geometry "+scene+"/"+i,next.vx.buffer===buffer&&f.geometry(.45)===cache&&f.p.every((p,k)=>p[3]===next.vx[k]&&p[4]===next.vy[k]&&p[8]===next.cs[k]));
 check("Dynamic SoA JS equals compiled hydrodynamics "+scene+"/"+i,g.hydroBackend==="wasm-simd"&&a.ax.every((v,j)=>Object.is(v,b.ax[j])&&Object.is(a.ay[j],b.ay[j])&&Object.is(a.du[j],b.du[j])));
 }
}
}

{
// Compare the compiled row and contiguous-column input paths directly.
// Dynamic velocity changes on a fixed spatial cache must never reuse stale data.
const F=require("./fluid.js"),S=require("./sph-world.js"),K=require("./sph-kernels.js");
const row=K.createHydro(),column=K.createHydro(),f=new F.Fluid().setGravityMode("js").setHydroMode("js");
for(const n of [257,1024,128,512]){
 f.restore(S.scene("fluidsulfide",n,{seed:7,variation:.35}).snapshot());
 for(let j=0;j<3;j++){
  const c=f.geometry(.45),v=f.velocityColumns(),p=f.p,ts=Float64Array.from(p,F.thermalSound2),sound=Float64Array.from(p,(q,i)=>Math.sqrt(q[8]+ts[i])),sig=sound.slice(),sig2=sound.slice(),div=new Float64Array(n),curl=new Float64Array(n),div2=div.slice(),curl2=curl.slice();
  row.shear(c,p,sound,sig,div,curl);column.shear(c,p,sound,sig2,div2,curl2,v);
  const equal=(a,b)=>a.every((v,i)=>Object.is(v,b[i]));
  check("WASM row/column shear exact "+n+"/"+j,equal(div,div2)&&equal(curl,curl2)&&equal(sig,sig2));
  const tp=Float64Array.from(p,(q,i)=>F.thermalCoeff(q[9])*q[5]*(1/c.rho[i])),pressure=Float64Array.from(p,(q,i)=>q[8]*Math.max(0,c.rho[i]-q[7])*(1/c.rho[i])*(1/c.rho[i])+tp[i]),lim=f.shearLimiter(c),a=new Float64Array(n),b=a.slice(),u=a.slice(),a2=a.slice(),b2=a.slice(),u2=a.slice();
  row.run(c,p,pressure,tp,ts,lim,a,b,u);column.run(c,p,pressure,tp,ts,lim,a2,b2,u2,"simd",v);
  check("WASM row/column hydrodynamics exact "+n+"/"+j,equal(a,a2)&&equal(b,b2)&&equal(u,u2));
  f.kick([],1e-8);
 }
 f.drift(1e-6);
}
}
