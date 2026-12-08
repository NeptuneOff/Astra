"use strict";
function createSPHSession(World,F,clock=()=>performance.now()){
 const world=new World.World();let diagnostics=null,lastDiag=-Infinity,diagnosticMs=0;
 function handle(d){
  let advance=null,refinement=null,edit=null;
  switch(d.type){
   case "scene":world.reset(d.scene,d.count,d.options);break;
   case "restore":world.restore(d.snapshot);break;
   case "add":world.add(d.body);break;
   case "refine":refinement=world.refine();break;
   case "editAggregate":edit=world.editAggregate(d.body);break;
   case "chemistry":world.setChemistry(d.enabled);break;
   case "advance":advance=world.advance(d.seconds,Math.max(1,Math.min(32,Math.trunc(d.budget)||8)),clock);break;
   default:throw Error("Commande inconnue");
  }
  return {...result(d,advance,refinement),edit}
 }
 // Cheap per-snapshot geometry from the most recent classified membership.
 // This is a visual sample only: classification, binding and edits still use world diagnostics.
 function kinematics(){
  const p=world.fluid.p,owner=world.aggregateTracker.owner,previous=world.aggregateTracker.previous;
  if(owner.length!==p.length)return [];
  const out=previous.map(g=>({id:g.id,m:0,x:0,y:0,vx:0,vy:0,r:0}));
  for(let i=0;i<p.length;i++){const j=owner[i];if(j<0||!out[j])continue;const q=p[i],g=out[j],m=q[0];g.m+=m;g.x+=m*q[1];g.y+=m*q[2];g.vx+=m*q[3];g.vy+=m*q[4]}
  for(const g of out)if(g.m>0){g.x/=g.m;g.y/=g.m;g.vx/=g.m;g.vy/=g.m}
  for(let i=0;i<p.length;i++){const g=out[owner[i]];if(!g)continue;const q=p[i];g.r=Math.max(g.r,Math.hypot(q[1]-g.x,q[2]-g.y)+q[6])}
  return out.filter(g=>g.m>0)
 }
 function result(d,advance=null,refinement=null,diagnosticInterval=250){const now=clock();if(d.type!=="advance"||!diagnostics||diagnostics.chemistry?.events!==world.chemistry.events||diagnostics.chemistry?.rejected!==world.chemistry.rejected||now-lastDiag>=Math.max(diagnosticInterval,Math.min(2000,diagnosticMs*8))){diagnostics=world.metrics();diagnosticMs=clock()-now;lastDiag=clock()}
  return {id:d.id,ok:true,gravityModel:F.gravityModel,gravityBackend:world.fluid.gravityBackend,t:world.t,seed:world.seed,variation:world.variation,chemistry:{...world.chemistry,products:world.chemistry.products.slice()},particles:world.fluid.pack(),diagnostics,kinematics:kinematics(),diagnosticAge:Math.max(0,clock()-lastDiag),diagnosticMs,advance,refinement}
 }
 handle.world=world;handle.result=result;return handle;
}
if(typeof module!=="undefined")module.exports=createSPHSession;
if(typeof window!=="undefined")window.AstraSPHSession=createSPHSession;
