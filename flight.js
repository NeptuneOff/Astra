"use strict";
function createFlight(){
 const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),angle=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
 function validate(frames){if(!Array.isArray(frames)||frames.length>30)throw Error("30 points de vue maximum");return frames.map(q=>{if(!q||!["x","y","s","angle","duration"].every(k=>Number.isFinite(q[k]))||q.s<1e-10||q.s>1e13||q.duration<.25||q.duration>60)throw Error("Point de vue invalide");return {x:q.x,y:q.y,s:q.s,angle:q.angle,duration:q.duration}})}
 function total(frames){return frames.slice(1).reduce((s,q)=>s+q.duration,0)}
 function sample(frames,time){if(!frames.length)return null;if(frames.length===1)return {...frames[0]};let remaining=clamp(time,0,total(frames));for(let i=1;i<frames.length;i++){const a=frames[i-1],b=frames[i],duration=b.duration;if(remaining<=duration||i===frames.length-1){const t=clamp(remaining/duration,0,1),e=t*t*(3-2*t);return {x:a.x+(b.x-a.x)*e,y:a.y+(b.y-a.y)*e,s:Math.exp(Math.log(a.s)+(Math.log(b.s)-Math.log(a.s))*e),angle:a.angle+angle(a.angle,b.angle)*e}}remaining-=duration}return {...frames.at(-1)}}
 class Flight{
 constructor(){this.frames=[];this.time=0;this.running=false}
 restore(frames){this.stop();this.frames=validate(frames)}
 add(cam,duration=3){if(this.frames.length>=30)throw Error("30 points de vue maximum");this.frames.push(validate([{x:cam.x,y:cam.y,s:cam.s,angle:cam.angle||0,duration}])[0]);this.stop();return this.frames.length}
 remove(i){if(i>=0&&i<this.frames.length)this.frames.splice(i,1);this.stop()}
 move(i,dir){const j=i+dir;if(i<0||j<0||i>=this.frames.length||j>=this.frames.length)return false;[this.frames[i],this.frames[j]]=[this.frames[j],this.frames[i]];this.stop();return true}
 play(){if(this.frames.length<2)return false;this.time=0;this.running=true;return true}
 stop(){this.running=false;this.time=0}
 seek(t){this.time=clamp(t,0,total(this.frames));return sample(this.frames,this.time)}
 advance(dt){if(!this.running)return null;const p=this.seek(this.time+Math.max(0,dt));if(this.time>=total(this.frames))this.running=false;return p}
 }
 return {Flight,validate,total,sample}
}
if(typeof module!=="undefined")module.exports=createFlight();
if(typeof window!=="undefined")window.AstraFlight=createFlight();
