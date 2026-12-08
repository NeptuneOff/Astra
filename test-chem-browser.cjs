"use strict";
const assert=require("node:assert/strict"),http=require("node:http"),fs=require("node:fs/promises"),path=require("node:path"),{chromium}=require("playwright");
const root=__dirname,server=http.createServer(async(req,res)=>{try{const u=new URL(req.url,"http://localhost"),file=path.resolve(root,u.pathname==="/"? "index.html":u.pathname.slice(1));if(!file.startsWith(root+path.sep)){res.writeHead(403);return res.end()}res.setHeader("Content-Type",file.endsWith(".html")?"text/html; charset=utf-8":file.endsWith(".css")?"text/css; charset=utf-8":"application/javascript; charset=utf-8");res.end(await fs.readFile(file))}catch{res.writeHead(404);res.end()}});
(async()=>{await new Promise(r=>server.listen(0,"127.0.0.1",r));let browser;try{
 browser=await chromium.launch({headless:true,args:["--no-sandbox"]});const url="http://127.0.0.1:"+server.address().port;
 const page=await browser.newPage({viewport:{width:1440,height:900}}),errors=[];page.on("pageerror",e=>errors.push(e.message));
 await page.goto(url+"/chem-lab.html");assert.equal(await page.locator("#palette button").count(),16);
 assert.match(await page.locator("#metrics").textContent(),/0.00 s/);
 await page.locator("#step").click();assert.match(await page.locator("#metrics").textContent(),/0.05 s/);
 assert(!/Formation de FeS0.000e\+0 mol/.test(await page.locator("#reactions").textContent()));
 await page.locator("#reset").click();await page.locator('[data-species="H2O"]').click();await page.locator("#temperature").fill("250");await page.locator("#radius").fill("1");
 const canvas=page.locator("#grid"),box=await canvas.boundingBox();await canvas.click({position:{x:box.width*.5,y:box.height*.5}});
 assert.match(await page.locator("#inspect").textContent(),/250.00 K/);assert.match(await page.locator("#inspect").textContent(),/100.0% \/ 0.0% \/ 0.0%/);
 await page.locator('[data-tool="heat"]').click();await page.locator("#joules").fill("100");await canvas.click({position:{x:box.width*.5,y:box.height*.5}});assert(!/250.00 K/.test(await page.locator("#inspect").textContent()));
 await page.locator("#view").selectOption("phase");await page.locator("#view").selectOption("temperature");
 await page.locator("#preset").selectOption("water");await page.locator("#load").click();await page.locator("#run").click();await page.waitForFunction(()=>!document.querySelector("#metrics").textContent.includes("0.00 s"));await page.locator("#run").click();
 assert.deepEqual(errors,[]);await page.screenshot({path:"astra-chemistry-desktop.png"});
 const mobile=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});await mobile.goto(url+"/chem-lab.html");assert.equal(await mobile.locator("#palette button").count(),16);assert(await mobile.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));await mobile.screenshot({path:"astra-chemistry-mobile.png"});console.log("Chemistry browser controls, desktop/mobile and phase transition passed");
 }finally{await browser?.close();server.close()}})().catch(e=>{console.error(e);process.exitCode=1;server.close()});
