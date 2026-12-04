"use strict";
const fs=require("node:fs");
const Eph=require("../ephemeris.js");
(async()=>{
 const jd=Number(process.argv[2]||2451545),out=process.argv[3]||"ephemeris-j2000.json";
 if(!Number.isFinite(jd))throw Error("Date julienne invalide");
 const entries=[];
 for(const [code] of Eph.catalog){
  const response=await fetch(Eph.url(code,jd),{signal:AbortSignal.timeout(25000)});
  if(!response.ok)throw Error("Horizons HTTP "+response.status+" pour "+code);
  const raw=await response.text(),row=Eph.parse(raw).find(x=>Math.abs(x.jd-jd)<1e-6);
  if(!row)throw Error("Date absente pour "+code);entries.push({code,row});console.log("Horizons "+code+" OK");
  await new Promise(resolve=>setTimeout(resolve,300));
 }
 const result=Eph.create(entries);
 const data={source:"NASA/JPL Horizons",jd,reference:"Ecliptic J2000, solar system barycenter, AU-D",entries};
 fs.writeFileSync(out,JSON.stringify(data,null,2)+"\n");
 console.log("ASTRA_EPHEMERIS="+JSON.stringify(data));
 console.log("Max discarded Z: "+result.maxZ+" AU");
})().catch(err=>{console.error(err);process.exitCode=1});
