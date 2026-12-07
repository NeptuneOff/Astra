"use strict";
self.window=self;
importScripts("galaxy.js?v=0340");
let g=null;
function publish(){const data=new Float32Array(g.p.length*3);for(let i=0;i<g.p.length;i++){const p=g.p[i];data[3*i]=p.x;data[3*i+1]=p.y;data[3*i+2]=p.group}self.postMessage({ok:true,t:g.t,data},[data.buffer])}
self.onmessage=e=>{try{if(e.data.type==="reset"){g=new self.AstraGalaxy.Galaxy(e.data.options);publish()}else if(e.data.type==="step"&&g){for(let i=0;i<Math.max(1,Math.min(3,e.data.steps||1));i++)g.step();publish()}}catch(err){self.postMessage({ok:false,error:String(err.message||err)})}};
