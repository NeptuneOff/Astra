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
  await page.locator("#lensOpen").click();assert.match(await page.locator("#lensResult").textContent(),/Einstein/);await page.locator("#lensClose").click();
  await page.locator("#hydroOpen").click();await page.locator("#hydroStep").click();assert.match(await page.locator("#hydroStatus").textContent(),/impulsion/);await page.locator("#hydroClose").click();
  await page.locator("#relativityOpen").click();await page.locator("#relCircular").click();await page.locator("#relStep").click();assert.match(await page.locator("#relStatus").textContent(),/r\/M/);await page.locator("#relativityClose").click();
  await page.locator("#galaxyOpen").click();await page.waitForFunction(()=>document.querySelector("#galaxyStatus").textContent.includes("macro-particules"));await page.locator("#galaxyStep").click();await page.waitForFunction(()=>document.querySelector("#galaxyStatus").textContent.includes("0.006"));await page.locator("#galaxyClose").click();
  await page.locator("#ephemerisOpen").click();assert.equal(await page.locator("#ephBody option").count(),10);await page.locator("#ephemerisClose").click();
  await page.locator("summary").filter({hasText:"MATIÈRE ET ROTATION"}).click();await page.locator("#tracerCount").fill("100");await page.locator("#tracerCreate").click();assert.match(await page.locator("#matterStatus").textContent(),/100 traceurs/);await page.locator("#save").click();await page.locator("#tracerClear").click();await page.locator("#load").click();assert.match(await page.locator("#telemetry").textContent(),/Traceurs sans masse100/);
  await page.screenshot({path:"astra-desktop.png"});
  const mobile=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1});
  mobile.on("pageerror",e=>errors.push(String(e)));await mobile.goto("http://127.0.0.1:8174");await mobile.locator("#focusCam").waitFor();await mobile.locator("#toggleRight").click();await mobile.locator("#objects button").first().waitFor();await mobile.locator("#toggleRight").click();await mobile.screenshot({path:"astra-mobile.png"});
  assert.deepEqual(errors,[]);console.log("Chromium desktop/mobile interaction tests passed");
 }finally{if(browser)await browser.close();server.kill()}
})().catch(e=>{console.error(e);process.exitCode=1});
