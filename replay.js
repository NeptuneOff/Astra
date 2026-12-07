"use strict";
function createReplay(){
 const MAX_BYTES=12_000_000,MAX_FRAMES=600,INTERVAL=100;
 const bytes=s=>s.length*2;
 function parseFrame(raw,validate){const d=validate(JSON.parse(raw));if(!Number.isFinite(d.t)||d.t<0)throw Error("Temps invalide");return d}
 class Replay{
 constructor(){this.clear()}
 clear(){this.frames=[];this.size=0;this.recording=false;this.index=0;this.last=-Infinity;this.reason=""}
 start(state,now){this.clear();this.recording=true;return this.capture(state,now,true)}
 capture(state,now,force=false){if(!this.recording||!Number.isFinite(state?.t)||state.t<0||!Number.isFinite(now)||!force&&now-this.last<INTERVAL)return false;const raw=JSON.stringify(state),size=bytes(raw),prev=this.frames.at(-1);if(prev&&state.t<prev.t){this.stop("Discontinuité temporelle");return false}if(prev&&raw===prev.raw)return false;if(this.frames.length>=MAX_FRAMES||this.size+size>MAX_BYTES){this.stop("Limite de mémoire ou d’images atteinte");return false}this.frames.push({t:state.t,raw});this.size+=size;this.index=this.frames.length-1;this.last=now;return true}
 stop(reason="Enregistrement terminé"){this.recording=false;this.reason=reason}
 at(index){if(!this.frames.length)return null;this.index=Math.max(0,Math.min(this.frames.length-1,Math.trunc(index)||0));return JSON.parse(this.frames[this.index].raw)}
 encode(){return JSON.stringify({format:"astra-replay",version:1,frames:this.frames.map(f=>JSON.parse(f.raw))})}
 decode(raw,validate){if(typeof raw!=="string"||bytes(raw)>MAX_BYTES+4096)throw Error("Fichier replay trop volumineux");const d=JSON.parse(raw);if(d?.format!=="astra-replay"||d.version!==1||!Array.isArray(d.frames)||!d.frames.length||d.frames.length>MAX_FRAMES)throw Error("Format replay invalide");const frames=[];let size=0,t=-Infinity;for(const f of d.frames){const s=JSON.stringify(validate(f));const q=parseFrame(s,x=>x);if(q.t<t)throw Error("Temps du replay non monotone");t=q.t;size+=bytes(s);if(size>MAX_BYTES)throw Error("Replay trop volumineux");frames.push({t,raw:s})}this.clear();this.frames=frames;this.size=size;this.reason="Replay importé";return frames.length}
 }
 // Fixed batch schedule independent of animation-frame duration.
 class Run{
 constructor(start,days,chunk){if(![start,days,chunk].every(Number.isFinite)||start<0||days<1e-6||chunk<1e-6||days/chunk>100000||start+days===start||start+Math.min(days,chunk)===start)throw Error("Durée ou pas de lot invalide");this.start=start;this.days=days;this.chunk=chunk;this.done=0;this.pending=Math.min(days,chunk);this.finished=false;this.calls=0}
 advance(engine,budget,after){if(this.finished)return 0;const ask=this.pending;if(!(ask>0)){this.finished=true;return 0}const a=engine.advance(ask,budget);if(!(a.advanced>0)){this.finished=true;throw Error("Le moteur ne peut plus avancer")}after(a.advanced);this.calls++;this.done=Math.min(this.days,this.done+a.advanced);const left=this.days-this.done,eps=Math.max(1e-12,Number.EPSILON*this.days*8);this.pending=a.remaining>1e-12?a.remaining:left>=this.chunk-eps?this.chunk:Math.max(0,left);if(left<=eps){this.done=this.days;this.finished=true}return a.advanced}
 }
 return {Replay,Run,MAX_BYTES,MAX_FRAMES,INTERVAL}
}
if(typeof module!=="undefined")module.exports=createReplay();
if(typeof window!=="undefined")window.AstraReplay=createReplay();
