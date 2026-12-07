"use strict";
const {chromium}=require("playwright");
const {spawn}=require("node:child_process");
const assert=require("node:assert/strict");
(async()=>{
 const server=spawn(process.execPath,["-e",`const http=require('node:http'),fs=require('node:fs'),path=require('node:path');http.createServer((req,res)=>{const u=new URL(req.url,'http://localhost');const name=u.pathname==='/'?'index.html':u.pathname.slice(1);const f=path.resolve(name);if(!f.startsWith(process.cwd()+path.sep)){res.writeHead(403);return res.end()}fs.readFile(f,(e,b)=>{if(e){res.writeHead(404);return res.end()}res.setHeader('Content-Type',f.endsWith('.html')?'text/html; charset=utf-8':'application/javascript; charset=utf-8');res.end(b)})}).listen(8174,'127.0.0.1')`],{stdio:"inherit"});
 let browser;
 try{
  for(let i=0;i<60;i++){try{await fetch("http://127.0.0.1:8174");break}catch{await new Promise(r=>setTimeout(r,100))}}
  browser=await chromium.launch({headless:true,args:["--no-sandbox"]});
  const page=await browser.newPage({viewport:{width:1440,height:900}}),errors=[];
  page.on("pageerror",e=>errors.push(String(e)));
  await page.goto("http://127.0.0.1:8174");await page.locator("#objects button").first().waitFor();
  assert.equal(await page.locator("#objects button").count(),5);
  await page.waitForFunction(()=>document.querySelector("#bootStatus").hidden);
  const scenePixels=await page.locator("#space").evaluate(c=>{const p=c.getContext("2d").getImageData(0,0,c.width,c.height).data;let warm=0,lit=0;for(let i=0;i<p.length;i+=4){if(p[i]>140&&p[i]>p[i+2]+25)warm++;if(Math.max(p[i],p[i+1],p[i+2])>100)lit++}return {width:c.width,height:c.height,warm,lit}});
  assert.ok(scenePixels.width>100&&scenePixels.height>100&&scenePixels.warm>10&&scenePixels.lit>50,JSON.stringify(scenePixels));
  console.log("Viewport startup and visible star pixels passed",scenePixels);
  const broken=await browser.newPage();await broken.route("**/fluid.js?*",r=>r.abort());await broken.goto("http://127.0.0.1:8174");await broken.locator("#bootRetry").waitFor();assert.match(await broken.locator("#bootMessage").textContent(),/ASTRA :/);await broken.close();

  await page.locator("#pauseCam").click();await page.locator("#focusCam").click();
  await page.waitForFunction(()=>document.querySelector("#targetMode").textContent.includes("Soleil"));
  await page.locator("#nextTarget").click();assert.equal(await page.locator("#targetName").textContent(),"Mercure");
  await page.locator("#fitCam").click();await page.locator("#scenario").selectOption("earth");
  assert.equal(await page.locator("#objects button").count(),2);
  await page.locator("#surfaceOpen").click();await page.locator("#surfaceMap").waitFor();
  await page.locator("#surfaceBrush").selectOption("height");await page.locator("#surfaceMap").click({position:{x:50,y:50}});
  assert.match(await page.locator("#surfaceReadout").textContent(),/altitude/);
  await page.locator("#surfaceClose").click();
  await page.locator("#objects button").nth(1).click();
  await page.locator("summary").filter({hasText:"LABORATOIRE"}).click();
  await page.locator("#predictionDays").fill("28");await page.locator("#predict").click();await page.waitForFunction(()=>document.querySelector("#predictionStatus").textContent.includes("Calcul terminé"));
  await page.locator("#measureTarget").click();await page.locator("#objects button").first().click();assert.match(await page.locator("#measureResult").textContent(),/Distance/);
  await page.locator("#settingsOpen").click();await page.locator("#libraryName").fill("QA");await page.locator("#librarySave").click();assert.match(await page.locator("#libraryStatus").textContent(),/enregistré/);
  await page.locator("#theme").selectOption("light");assert.equal(await page.locator("body").getAttribute("data-theme"),"light");
  await page.locator("#tutorialOpen").click();assert.equal(await page.locator("#tutorialTitle").textContent(),"Bienvenue");await page.locator("#tutorialNext").click();await page.locator("#tutorialClose").click();
  await page.locator("#scenario").selectOption("supernova");await page.locator("summary").filter({hasText:"RAYONNEMENT ET ÉTOILES"}).click();await page.locator("#supernova").click();assert.ok(await page.locator("#objects button").count()>2);
  await page.locator("#scenario").selectOption("inner");
  await page.locator("#hrOpen").click();await page.locator("#hrCanvas").waitFor();await page.locator("#hrClose").click();
  await page.locator("summary").filter({hasText:"Physique avancée"}).click();await page.locator("#fxTides").check();await page.locator("#save").click();await page.locator("#fxTides").uncheck();await page.locator("#load").click();assert.equal(await page.locator("#fxTides").isChecked(),true);
  await page.locator("#scenario").selectOption("sphimpact");assert.equal(await page.locator("#fxSPH").isChecked(),true);await page.locator("#stepCam").click();await page.waitForFunction(()=>document.querySelector("#objects").textContent.includes("Éjecta SPH"));assert.match(await page.locator("#events").textContent(),/SPH :/);
  await page.locator("#save").click();await page.locator("#fxSPH").uncheck();await page.locator("#load").click();assert.equal(await page.locator("#fxSPH").isChecked(),true);await page.locator("#fxSPH").uncheck();
  await page.locator("#scenario").selectOption("earth");await page.locator("#fxJ2").check();await page.locator("#objects button").nth(1).click();await page.locator("#predictionDays").fill("28");await page.locator("#predict").click();await page.waitForFunction(()=>document.querySelector("#predictionStatus").textContent.includes("Calcul terminé"));await page.locator("#fxJ2").uncheck();
  await page.locator("#scenario").selectOption("inner");
  await page.locator("#lensOpen").click();assert.match(await page.locator("#lensResult").textContent(),/Einstein/);await page.locator("#lensClose").click();
  await page.locator("#hydroOpen").click();await page.locator("#hydroStep").click();assert.match(await page.locator("#hydroStatus").textContent(),/impulsion/);await page.locator("#hydroClose").click();
  await page.locator("#relativityOpen").click();await page.locator("#relCircular").click();await page.locator("#relStep").click();assert.match(await page.locator("#relStatus").textContent(),/r\/M/);await page.locator("#relMetric").selectOption("kerr");await page.locator("#relSpin").fill("0.9");await page.locator("#relCircular").click();assert.match(await page.locator("#relStatus").textContent(),/ISCO 2.32088/);await page.locator("#relDirection").selectOption("-1");await page.locator("#relCircular").click();assert.match(await page.locator("#relStatus").textContent(),/ISCO 8.71735/);await page.locator("#relStep").click();await page.locator("#relMetric").selectOption("schwarzschild");await page.locator("#relativityClose").click();
  await page.locator("#galaxyOpen").click();await page.waitForFunction(()=>document.querySelector("#galaxyStatus").textContent.includes("macro-particules"));await page.locator("#galaxyStep").click();await page.waitForFunction(()=>document.querySelector("#galaxyStatus").textContent.includes("0.006"));await page.locator("#galaxyClose").click();
  await page.locator("#ephemerisOpen").click();assert.equal(await page.locator("#ephBody option").count(),10);await page.locator("#ephemerisClose").click();
  await page.locator("#scenario").selectOption("j2000");assert.equal(await page.locator("#objects button").count(),10);assert.match(await page.locator("#notice").textContent(),/J2000/);await page.locator("#objects button").filter({hasText:"Terre"}).first().click();
  await page.locator("summary").filter({hasText:"MATIÈRE ET ROTATION"}).click();await page.locator("#profileOpen").click();assert.match(await page.locator("#profileResult").textContent(),/Pa/);await page.locator("#profileClose").click();await page.locator("#interiorOpen").click();assert.match(await page.locator("#interiorStatus").textContent(),/P centrale/);await page.locator("#interiorMetric").selectOption("density");await page.locator("#interiorApply").click();assert.match(await page.locator("#matterStatus").textContent(),/Rayon hydrostatique appliqué/);await page.locator("#scenario").selectOption("inner");await page.locator("#tracerCount").fill("100");await page.locator("#tracerCreate").click();assert.match(await page.locator("#matterStatus").textContent(),/100 traceurs/);await page.locator("#save").click();await page.locator("#tracerClear").click();await page.locator("#load").click();assert.match(await page.locator("#telemetry").textContent(),/Traceurs sans masse100/);
  await page.locator("#scenario").selectOption("inner");await page.locator("#flightOpen").click();await page.locator("#flightCapture").click();await page.locator("#flightDuration").fill("0.25");await page.locator("#zoomIn").click();await page.waitForTimeout(200);await page.locator("#flightCapture").click();assert.equal(await page.locator("#flightList option").count(),2);await page.locator("#flightPlay").click();await page.waitForFunction(()=>document.querySelector("#flightPlay").textContent==="Lecture"&&Number(document.querySelector("#flightSeek").value)>=.25);
  await page.locator("#flightClose").click();await page.locator("#save").click();await page.locator("#flightOpen").click();await page.locator("#flightClear").click();assert.equal(await page.locator("#flightList option").count(),0);await page.locator("#flightClose").click();await page.locator("#load").click();await page.locator("#flightOpen").click();assert.equal(await page.locator("#flightList option").count(),2);await page.locator("#flightClose").click();
  await page.locator("#scenario").selectOption("earth");await page.locator("#replayOpen").click();await page.locator("#replayRecord").click();await page.locator("#stepCam").click();await page.locator("#stepCam").click();await page.locator("#replayEnd").click();assert.ok(Number(await page.locator("#replaySeek").getAttribute("max"))>=2);
  const readTime=()=>page.locator("#replayStatus").textContent();await page.locator("#replayPrev").click();assert.match(await readTime(),/APERÇU/);assert.equal(await page.locator("#cameraBar").evaluate(e=>e.inert),true);
  await page.locator("#replayReturn").click();assert.equal(await page.locator("#cameraBar").evaluate(e=>e.inert),false);
  await page.locator("#replayPrev").click();await page.locator("#replayBranch").click();assert.match(await page.locator("#notice").textContent(),/branche temporelle/);
  const dlPromise=page.waitForEvent("download");await page.locator("#replayExport").click();const dl=await dlPromise;assert.equal(dl.suggestedFilename(),"astra-replay.json");const replayPath=await dl.path();await page.locator("#replayFile").setInputFiles(replayPath);await page.waitForFunction(()=>document.querySelector("#replayStatus").textContent.includes("Replay importé"));
  await page.locator("#batchDays").fill("0.3");await page.locator("#batchChunk").fill("0.1");await page.locator("#batchStart").click();await page.waitForFunction(()=>document.querySelector("#batchStatus").textContent.includes("Terminé"));assert.match(await page.locator("#batchStatus").textContent(),/0.3 j/);assert.match(await page.locator("#batchStatus").textContent(),/Worker/);
  await page.locator("#replayClose").click();await page.locator("#scenario").selectOption("sphimpact");await page.locator("#replayOpen").click();
  await page.locator("#batchDays").fill("0.001");await page.locator("#batchChunk").fill("0.001");await page.locator("#batchStart").click();
  await page.waitForFunction(()=>document.querySelector("#batchStatus").textContent.includes("Terminé"));assert.match(await page.locator("#batchStatus").textContent(),/Worker/);assert.match(await page.locator("#events").textContent(),/SPH :/);
  await page.locator("#batchWorkerMode").uncheck();await page.locator("#batchStart").click();await page.waitForFunction(()=>document.querySelector("#batchStatus").textContent.includes("Terminé"));assert.doesNotMatch(await page.locator("#batchStatus").textContent(),/Worker/);await page.locator("#batchWorkerMode").check();
  await page.locator("#replayClose").click();await page.locator("#scenario").selectOption("inner");
  await page.locator("#settingsOpen").click();await page.locator("#shareUniverse").click();await page.waitForFunction(()=>document.querySelector("#shareLink").value.includes("#astra="));const share=await page.locator("#shareLink").inputValue();await page.locator("#settingsClose").click();
  const shared=await browser.newPage({viewport:{width:1280,height:800}});shared.on("pageerror",e=>errors.push(String(e)));await shared.goto(share);await shared.locator("#objects button").first().waitFor();assert.equal(await shared.locator("#objects button").count(),5);await shared.close();
  await page.locator("#settingsOpen").click();await page.locator("#videoFPS").selectOption("24");await page.locator("#videoStart").click();await page.locator("#videoStop").waitFor();await page.waitForTimeout(600);
  const videoDownload=page.waitForEvent("download");await page.locator("#videoStop").click();const vd=await videoDownload;assert.match(vd.suggestedFilename(),/^astra-\d+\.(webm|mp4)$/);const videoPath=await vd.path();assert.ok(require("node:fs").statSync(videoPath).size>100);await page.locator("#videoStop").waitFor({state:"hidden"});
  console.log("Canvas video export passed");
  await page.locator("#settingsOpen").click();await page.locator("#liveWorkerMode").check();await page.locator("#settingsClose").click();
  await page.locator("#scenario").selectOption("earth");if(await page.locator("#pauseCam").getAttribute("aria-label")==="Reprendre")await page.locator("#pauseCam").click();
  await page.waitForFunction(()=>document.querySelector("#liveWorkerStatus").textContent.includes("Worker actif"));
  await page.locator("#pauseCam").click();assert.equal(await page.locator("#pauseCam").getAttribute("aria-label"),"Reprendre");
  await page.locator("#settingsOpen").click();await page.locator("#liveWorkerMode").uncheck();await page.locator("#settingsClose").click();
  console.log("Interactive physics Worker passed");
  await page.locator("#scenario").selectOption("masscollapse");
  assert.match(await page.locator("#telemetry").textContent(),/Particules massives256/);
  await page.locator("#stepCam").click();assert.match(await page.locator("#telemetry").textContent(),/Masse particulaire/);
  await page.locator("#save").click();await page.locator("#scenario").selectOption("inner");await page.locator("#load").click();
  assert.match(await page.locator("#telemetry").textContent(),/Masse particulaire/);
  const matterDetails=page.locator("details").filter({has:page.locator("#cloudPromote")});await matterDetails.evaluate(e=>e.open=true);
  await page.locator("#cloudPromote").click();assert.match(await page.locator("#cloudStatus").textContent(),/converti/);
  await page.locator("#scenario").selectOption("massdisk");assert.match(await page.locator("#telemetry").textContent(),/Particules massives256/);
  await page.locator("#settingsOpen").click();await page.locator("#liveWorkerMode").check();await page.locator("#settingsClose").click();
  await page.locator("#pauseCam").click();await page.waitForFunction(()=>document.querySelector("#liveWorkerStatus").textContent.includes("Worker actif"));await page.locator("#pauseCam").click();
  await page.locator("#settingsOpen").click();await page.locator("#liveWorkerMode").uncheck();await page.locator("#settingsClose").click();
  console.log("Massive particle scenarios, saves, promotion and Worker passed");
  await page.locator("#fluidResolution").selectOption("1024");await page.locator("#scenario").selectOption("fluidimpact");
  assert.match(await page.locator("#telemetry").textContent(),/Particules SPH1024/);
  await page.locator("#stepCam").click();assert.match(await page.locator("#telemetry").textContent(),/Masse SPH/);
  await page.locator("#save").click();await page.locator("#scenario").selectOption("empty");await page.locator("#load").click();
  assert.match(await page.locator("#telemetry").textContent(),/Particules SPH1024/);
  await page.locator("#pauseCam").click();await page.waitForFunction(()=>document.querySelector("#liveWorkerStatus").textContent.includes("Worker actif"));await page.locator("#pauseCam").click();
  await page.locator("#scenario").selectOption("earth");await page.locator("details").filter({has:page.locator("#fluidConvert")}).evaluate(e=>e.open=true);
  await page.locator("#fluidCount").fill("128");await page.locator("#fluidConvert").click();assert.match(await page.locator("#telemetry").textContent(),/Particules SPH128/);
  await page.locator("#settingsOpen").click();await page.locator("#liveWorkerMode").uncheck();await page.locator("#settingsClose").click();
  console.log("Continuous SPH main-world scenarios, conversion, saves and Worker passed");
  await page.locator("#scenario").selectOption("collision");assert.equal(await page.locator("#fxFluidAuto").isChecked(),true);
  for(let i=0;i<20;i++){await page.locator("#stepCam").click();if((await page.locator("#telemetry").textContent()).includes("Particules SPH1536"))break}
  assert.match(await page.locator("#telemetry").textContent(),/Particules SPH1536/);assert.match(await page.locator("#events").textContent(),/résolution automatique/);
  await page.locator("#fluidFocusCam").click();assert.match(await page.locator("#targetMode").textContent(),/Structure SPH dominante/);
  await page.locator("#fluidResolution").selectOption("4096");await page.locator("#scenario").selectOption("fluidimpact");assert.match(await page.locator("#telemetry").textContent(),/Particules SPH4096/);
  await page.locator("#scenario").selectOption("earth");
  console.log("Automatic material resolution and high resolution scene passed");
  await page.locator("#fluidResolution").selectOption("1024");await page.locator("#scenario").selectOption("fluidmoon");assert.match(await page.locator("#telemetry").textContent(),/Particules SPH1024/);assert.match(await page.locator("#telemetry").textContent(),/Agrégats liés/);assert.match(await page.locator("#telemetry").textContent(),/Satellites candidats/);
  await page.locator("#stepCam").click();await page.locator("#fluidFocusCam").click();
  await page.locator("details").filter({has:page.locator("#fluidRefine")}).evaluate(e=>e.open=true);
  await page.locator("#fluidRefine").click();assert.match(await page.locator("#fluidStatus").textContent(),/particules|Aucune zone|refusé|Capacité/);
  if(await page.locator("#fluidSatellite").isEnabled()){await page.locator("#fluidSatellite").click();assert.match(await page.locator("#targetMode").textContent(),/Satellite candidat/)}
  await page.locator("#scenario").selectOption("earth");
  console.log("SPH debris disk, bound structure telemetry, refinement and camera passed");
  await page.locator("#collisionOpen").click();await page.locator("#quickResolution").selectOption("1024");await page.locator("#quickPlay").uncheck();await page.locator('[data-scene="fluidimpact"]').click();await page.locator("#sphDock").waitFor();
  assert.match(await page.locator("#dockCount").textContent(),/1.?024/);assert.equal(await page.locator("#pauseCam").getAttribute("aria-label"),"Reprendre");
  await page.locator("#dockHeat").click();assert.equal(await page.locator("#fluidColor").inputValue(),"heat");await page.locator("#dockFold").click();assert.equal(await page.locator("#dockBody").isVisible(),false);await page.locator("#dockFold").click();await page.locator("#dockFocus").click();
  await page.locator("#pauseCam").click();await page.waitForFunction(()=>document.querySelector("#liveWorkerStatus").textContent.includes("Worker actif"));assert.match(await page.locator("#dockCount").textContent(),/1.?024/);await page.locator("#pauseCam").click();
  await page.locator("#settingsOpen").click();await page.locator("#renderQuality").selectOption("eco");assert.match(await page.locator("#renderStatus").textContent(),/30 FPS/);await page.locator("#renderQuality").selectOption("full");await page.locator("#settingsClose").click();
  await page.locator("#scenario").selectOption("earth");assert.equal(await page.locator("#sphDock").isVisible(),false);
  console.log("Quick particle launcher, scene dock, packed Worker and render quality passed");
  await page.locator("#collisionOpen").click();await page.locator("#quickResolution").selectOption("1024");await page.locator("#customImpactDetails summary").click();await page.locator("#impactSpeed").fill("0");await page.locator("#customImpactLaunch").click();assert.match(await page.locator("#customImpactStatus").textContent(),/hors limites/);
  await page.locator("#impactSpeed").fill("20");await page.locator("#impactOffset").fill("0.8");await page.locator("#customImpactLaunch").click();assert.equal(await page.locator("#scenario").inputValue(),"fluidcustom");assert.match(await page.locator("#dockCount").textContent(),/1.?024/);assert.match(await page.locator("#telemetry").textContent(),/Masse SPH/);await page.locator("#scenario").selectOption("earth");
  console.log("Custom impact builder validation and launch passed");








  const gpuResult=await page.evaluate(async()=>{if(!navigator.gpu)return "unsupported";const adapter=await navigator.gpu.requestAdapter();if(!adapter)return "no-adapter";const p=[{x:-1,y:0,vx:0,vy:-.3,m:.5,group:-1},{x:1,y:0,vx:0,vy:.3,m:.5,group:1}];const g=await window.AstraGPU.create(p,{dt:.006,soft:.025});try{const q=await g.step();if(!Array.from(q.state).every(Number.isFinite)||q.state[0]<=-1)throw Error("GPU integration incorrect");return "computed"}finally{g.dispose()}});console.log("WebGPU validation: "+gpuResult);
  await page.screenshot({path:"astra-desktop.png"});
  const mobile=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1});
  mobile.on("pageerror",e=>errors.push(String(e)));await mobile.goto("http://127.0.0.1:8174");await mobile.locator("#focusCam").waitFor();await mobile.locator("#toggleRight").click();await mobile.locator("#objects button").first().waitFor();await mobile.locator("#toggleRight").click();await mobile.locator("#collisionOpen").click();await mobile.locator("#quickResolution").selectOption("1024");await mobile.locator("#quickPlay").uncheck();await mobile.locator('[data-scene="fluidimpact"]').click();await mobile.locator("#sphDock").waitFor();await mobile.locator("#dockFold").click();await mobile.screenshot({path:"astra-mobile.png"});
  assert.deepEqual(errors,[]);console.log("Chromium desktop/mobile interaction tests passed");
 }finally{if(browser)await browser.close();server.kill()}
})().catch(e=>{console.error(e);process.exitCode=1});
