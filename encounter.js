"use strict";
function createEncounter(P,maxCount=65536){
 const {AU,DAY,G}=P;
 function setup({mass=1,radius=6371,ratio=.136,impactorRadius=3377,speed=10,offset=.42,contactSpeed=null,contactAngle=null,escapeRatio=null,spinHours=0,spinHours2=0,count=2048}={}){
  if(![mass,radius,ratio,impactorRadius,speed,offset,count].every(Number.isFinite)||mass<.000001||mass>10||radius<10||radius>50000||ratio<.001||ratio>3||impactorRadius<10||impactorRadius>50000||speed<.1||speed>100||offset<0||offset>1||!Number.isInteger(count)||count<64||count>maxCount)throw Error("Paramètres d'impact hors limites");
  const m1=mass/332946,m2=m1*ratio,R=radius*1000/AU,r=impactorRadius*1000/AU,contact=R+r,d0=1.15*contact,mu=G*(m1+m2),escape=Math.sqrt(2*mu/contact);
  let v=speed*1000*DAY/AU,bOffset=offset;
  if(contactAngle!==null||contactSpeed!==null||escapeRatio!==null){
   if(!Number.isFinite(contactAngle)||contactAngle<0||contactAngle>=90||(contactSpeed===null)===(escapeRatio===null)||contactSpeed!==null&&(!Number.isFinite(contactSpeed)||contactSpeed<.1||contactSpeed>100)||escapeRatio!==null&&(!Number.isFinite(escapeRatio)||escapeRatio<=0))throw Error("Paramètres au contact hors limites : angle et une seule vitesse requis");
   const vc=escapeRatio!==null?escapeRatio*escape:contactSpeed*1000*DAY/AU,angle=contactAngle*Math.PI/180;
   if(vc*AU/DAY/1000>100)throw Error("Vitesse au contact hors limites");
   v=Math.sqrt(vc*vc-2*mu*(1/contact-1/d0));bOffset=vc*Math.sin(angle)/v;
   if(!Number.isFinite(v)||v<=0||!Number.isFinite(bOffset)||bOffset>=1.15)throw Error("Géométrie de rencontre impossible");
  }
  if(![spinHours,spinHours2].every(Number.isFinite)||[spinHours,spinHours2].some(x=>x!==0&&Math.abs(x)<.1))throw Error("Rotation hors limites");
  const y=bOffset*contact,x=Math.sqrt(d0*d0-y*y),n1=Math.max(32,Math.min(count-32,Math.round(count*R*R/(R*R+r*r)))),f=m2/(m1+m2),vc=Math.sqrt(v*v+2*mu*(1/contact-1/d0)),sine=bOffset*v/vc;
  if(sine>1+1e-12)throw Error("Trajectoire sans contact");
  return {a:{m:m1,r:R,x:-x*f,y:-y*f,vx:v*f,vy:0,matter:{spin:spinHours?48*Math.PI/spinHours:0,spinExact:true}},b:{m:m2,r,x:x*(1-f),y:y*(1-f),vx:-v*(1-f),vy:0,matter:{spin:spinHours2?48*Math.PI/spinHours2:0,spinExact:true}},n1,n2:count-n1,predicted:{angle:Math.asin(Math.min(1,sine))*180/Math.PI,speed:vc*AU/DAY/1000,escapeRatio:vc/escape,offset:bOffset}};
 }
 return {setup}
}
if(typeof module!=="undefined"){const P=require("./physics.js");module.exports=createEncounter(P);module.exports.createExperimentalEncounter=()=>createEncounter(P,131072)}
if(typeof window!=="undefined")window.AstraEncounter=createEncounter(window.AstraPhysics,(typeof location!=="undefined"&&new URLSearchParams(location.search).get("experimentalCapacity")==="1"?131072:65536));
