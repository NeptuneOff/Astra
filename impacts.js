"use strict";
function createImpacts(P){
const {G,AU,MS,DAY}=P;
function impact(a,b){const m=a.m+b.m,mu=a.m*b.m/m,v2=(a.vx-b.vx)**2+(a.vy-b.vy)**2,R=Math.cbrt(a.r**3+b.r**3),Q=.5*mu*v2/m,bind=.6*G*m/R;return {Q,bind,ratio:Q/bind,specificJ:Q*(AU/DAY)**2}}
function fragment(a,b,n,slots,seed=1){const data=impact(a,b);if(data.ratio<1.5||slots<4||n.matter?.type==="blackhole"||!Number.isFinite(data.ratio))return [];const count=Math.min(12,2*Math.floor(slots/2)),fraction=Math.min(.75,.35*(data.ratio-1.5)/data.ratio+.15),total=n.m,m=total*fraction/count,rem=total-count*m,oldR=n.r,newR=oldR*Math.cbrt(rem/total),r=oldR*Math.cbrt(m/total),distance=Math.max(2.5*(newR+r),r/Math.sin(Math.PI/count)*1.5),speed=Math.sqrt(.2*data.Q*total/(m*count)),base=Math.atan2(a.y-b.y,a.x-b.x);const fragments=[];for(let i=0;i<count;i++){const angle=base+2*Math.PI*i/count,dx=Math.cos(angle),dy=Math.sin(angle);const q=JSON.parse(JSON.stringify(n));q.id=n.id+"-frag-"+seed+"-"+i;q.name="Fragment "+(i+1)+" · "+n.name;q.m=m;q.r=r;q.x=n.x+dx*distance;q.y=n.y+dy*distance;q.vx=n.vx+dx*speed;q.vy=n.vy+dy*speed;q.color="#a6a0a1";delete q.surface;if(q.matter){q.matter.atmosphere*=m/total;q.matter.type="body";q.matter.spin=0}if(q.climate)q.climate.luminosity=0;fragments.push(q)}n.m=rem;n.r=newR;if(n.surface){n.surface.waterVolume*=rem/total;n.surface.vaporMass=(n.surface.vaporMass||0)*rem/total;}if(n.matter){n.matter.atmosphere*=rem/total;n.matter.spin*=Math.pow(total/rem,5/3)}return fragments}
return {impact,fragment}
}
if(typeof module!=="undefined")module.exports=createImpacts(require("./physics.js"));
if(typeof window!=="undefined")window.AstraImpacts=createImpacts(window.AstraPhysics);
