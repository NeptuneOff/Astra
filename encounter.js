"use strict";
function createEncounter(P){
 const {AU,DAY}=P;
 function setup({mass=1,radius=6371,ratio=.136,impactorRadius=3377,speed=10,offset=.42,count=2048}={}){
  if(![mass,radius,ratio,impactorRadius,speed,offset,count].every(Number.isFinite)||mass<.000001||mass>10||radius<10||radius>50000||ratio<.001||ratio>3||impactorRadius<10||impactorRadius>50000||speed<.1||speed>100||offset<0||offset>1||!Number.isInteger(count)||count<64||count>32768)throw Error("Paramètres d'impact hors limites");
  const m1=mass/332946,m2=m1*ratio,R=radius*1000/AU,r=impactorRadius*1000/AU,v=speed*1000*DAY/AU,contact=R+r,y=offset*contact,x=Math.sqrt((1.15*contact)**2-y*y),n1=Math.max(32,Math.min(count-32,Math.round(count*R*R/(R*R+r*r)))),f=m2/(m1+m2);
  return {a:{m:m1,r:R,x:-x*f,y:-y*f,vx:v*f,vy:0},b:{m:m2,r,x:x*(1-f),y:y*(1-f),vx:-v*(1-f),vy:0},n1,n2:count-n1};
 }
 return {setup}
}
if(typeof module!=="undefined")module.exports=createEncounter(require("./physics.js"));
if(typeof window!=="undefined")window.AstraEncounter=createEncounter(window.AstraPhysics);
