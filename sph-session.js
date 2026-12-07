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
   case "advance":advance=world.advance(d.seconds,Math.max(1,Math.min(32,Math.trunc(d.budget)||8)),clock);break;
   default:throw Error("Commande inconnue");
  }
  return {...result(d,advance,refinement),edit}
 }
 function result(d,advance=null,refinement=null,diagnosticInterval=250){const now=clock();if(d.type!=="advance"||!diagnostics||now-lastDiag>=Math.max(diagnosticInterval,Math.min(2000,diagnosticMs*8))){diagnostics=world.metrics();diagnosticMs=clock()-now;lastDiag=clock()}
  return {id:d.id,ok:true,t:world.t,seed:world.seed,variation:world.variation,particles:world.fluid.pack(),diagnostics,diagnosticAge:Math.max(0,clock()-lastDiag),diagnosticMs,advance,refinement}
 }
 handle.world=world;handle.result=result;return handle;
}
if(typeof module!=="undefined")module.exports=createSPHSession;
if(typeof window!=="undefined")window.AstraSPHSession=createSPHSession;
