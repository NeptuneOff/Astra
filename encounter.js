"use strict";
function createEncounter(P){
 const {AU,DAY}=P;
 function setup({mass=1,radius=6371,ratio=.136,impactorRadius=3377,speed=10,offset=.42,contactSpeed=null,contactAngle=null,escapeRatio=null,spinHours=0,spinHours2=0,count=2048}={}){
  if(![mass,radius,ratio,impactorRadius,speed,offset,count].every(Number.isFinite)||mass<.000001||mass>10||radius<10||radius>50000||ratio<.001||ratio>3||impactorRadius<10||impactorRadius>50000||speed<.1||speed>100||offset<0||offset>1||!Number.isInteger(count)||count<64||count>65536)throw Error("Paramètres d'impact hors limites");
  const m1=mass/332946,m2=m1*ratio,R=radius*1000/AU,r=impactorRadius*1000/AU,contact=R+r,d0=1.15*contact,mu=P.G*(m1+m2),escape=Math.sqrt(2*mu/contact);let v=speed*1000*DAY/AU,bOffset=offset;if(contactAngle!==null||contactSpeed!==null||escapeRatio!==null){const vc=escapeRatio!==null?escapeRatio*escape:contactSpeed*1000*DAY/AU,angle=contactAngle*Math.PI/180;if(!Number.isFinite(vc)||vc<=0||!Number.isFinite(angle)||angle<0||angle>=Math.PI/2)throw Error('Paramètres au contact invalides');v=Math.sqrt(vc*vc-2*mu*(1/contact-1/d0));bOffset=vc*Math.sin(angle)/v;if(!Number.isFinite(v)||v<=0||bOffset>=1.15)throw Error('Géométrie de rencontre impossible')}if(![spinHours,spinHours2].every(Number.isFinite)||[spinHours,spinHours2].some(x=>x!==0&&Math.abs(x)<.1))throw Error('Rotation invalide');const y=bOffset*contact,x=Math.sqrt(d0*d0-y*y),n1=Math.max(32,Math.min(count-32,Math.round(count*R*R/(R*R+r*r)))),f=m2/(m1+m2);
  const vc=Math.sqrt(v*v+2*mu*(1/contact-1/d0)),angle=Math.asin(Math.min(1,bOffset*v/vc))*180/Math.PI;return {a:{m:m1,r:R,x:-x*f,y:-y*f,vx:v*f,vy:0,matter:{spin:spinHours?48*Math.PI/spinHours:0}},b:{m:m2,r,x:x*(1-f),y:y*(1-f),vx:-v*(1-f),vy:0,matter:{spin:spinHours2?48*Math.PI/spinHours2:0}},n1,n2:count-n1,predicted:{angle,speed:vc*AU/DAY/1000,escapeRatio:vc/escape,offset:bOffset}};
 }
 return {setup}
}
if(typeof module!=="undefined")module.exports=createEncounter(require("./physics.js"));
if(typeof window!=="undefined")window.AstraEncounter=createEncounter(window.AstraPhysics);
