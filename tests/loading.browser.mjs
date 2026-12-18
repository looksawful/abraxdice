import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { evaluationValue, waitForValue, localBase } from './browser-assertions.mjs';

const executable = process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
test('loading stays local, truthful and nonblocking across initial load, media and routes', { timeout: 240000 }, async t => {
  const base = process.env.ABRAXDICE_TEST_URL || await localBase(t);
  const evidence = process.env.ABRAXDICE_LOADING_EVIDENCE;
  let delayedBase;
  if(evidence){
    // Serve the real rendered document in two chunks: this is a slow initial HTML response, not a second loader.
    const proxy=createServer(async(request,response)=>{
      try{
        const upstream=await fetch(new URL(request.url,base));
        response.writeHead(upstream.status,{'Content-Type':upstream.headers.get('content-type')||'application/octet-stream'});
        if(request.url==='/'){
          const html=await upstream.text(), split=html.indexOf('<div class="site storefront-shell');
          if(split<0)throw new Error('shared shell boundary not found');
          response.write(html.slice(0,split));
          setTimeout(()=>response.end(html.slice(split)),2500);
        }else response.end(Buffer.from(await upstream.arrayBuffer()));
      }catch(error){response.destroy(error)}
    });
    await new Promise(resolve=>proxy.listen(0,'127.0.0.1',resolve));
    delayedBase='http://127.0.0.1:'+proxy.address().port+'/';
    t.after(()=>{proxy.closeAllConnections();return new Promise(resolve=>proxy.close(resolve))});
  }
  const profile = mkdtempSync(join(tmpdir(), 'abraxdice-loading-'));
  const browser = spawn(executable, ['--headless=new','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--remote-debugging-port=0','--user-data-dir='+profile,'--no-first-run','--disable-extensions','about:blank'], {windowsHide:true,stdio:'ignore'});
  let socket, send;
  try {
    let port;
    for(let i=0;i<100&&!port;i++){try{port=Number(readFileSync(join(profile,'DevToolsActivePort'),'utf8').split('\n')[0])}catch{} if(!port)await pause(100)}
    assert.ok(port,'test browser started');
    const target=await(await fetch('http://127.0.0.1:'+port+'/json/new?about:blank',{method:'PUT'})).json();
    socket=new WebSocket(target.webSocketDebuggerUrl);
    await new Promise((resolve,reject)=>{socket.onopen=resolve;socket.onerror=reject});
    let id=0; const pending=new Map(), errors=[], held=[];
    socket.onmessage=event=>{const message=JSON.parse(event.data);if(message.id){const call=pending.get(message.id);pending.delete(message.id);message.error?call.reject(new Error(JSON.stringify(message.error))):call.resolve(message.result)}else if(message.method==='Fetch.requestPaused')held.push(message.params.requestId);else if(message.method==='Runtime.exceptionThrown')errors.push(message.params.exceptionDetails.exception?.description||message.params.exceptionDetails.text)};
    send=(method,params={})=>new Promise((resolve,reject)=>{const key=++id;pending.set(key,{resolve,reject});socket.send(JSON.stringify({id:key,method,params}))});
    const ev=async expression=>evaluationValue(await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true}));
    const until=expression=>waitForValue(ev,expression,{attempts:900,check:()=>assert.deepEqual(errors,[])});
    await send('Page.enable');await send('Runtime.enable');await send('Network.enable');
    await send('Network.setCacheDisabled',{cacheDisabled:true});
    await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
    await send('Emulation.setDeviceMetricsOverride',{width:1440,height:1000,deviceScaleFactor:1,mobile:false});
    if(evidence){
      await t.test('the actual initial loader appears during a slow document response and releases when it finishes',async()=>{
        await send('Page.navigate',{url:delayedBase});
        await until('document.querySelector("[data-initial-loader]") && getComputedStyle(document.querySelector("[data-initial-loader]")).visibility==="visible" && getComputedStyle(document.querySelector("[data-initial-loader]")).opacity==="1"');
        for(const [width,height,name] of [[1440,1000,'initial-loader-desktop.png'],[390,844,'initial-loader-mobile.png']]){
          await send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:width<500});
          const shot=await send('Page.captureScreenshot',{format:'png'});
          writeFileSync(join(evidence,name),Buffer.from(shot.data,'base64'));
        }
        await until('document.documentElement.dataset.shellReady==="true"');
        assert.equal(await ev('getComputedStyle(document.querySelector("[data-initial-loader]")).visibility'),'hidden');
        await send('Emulation.setDeviceMetricsOverride',{width:1440,height:1000,deviceScaleFactor:1,mobile:false});
      });
    }
    // Real model requests remain pending; a usable shell must not wait for them.
    await send('Fetch.enable',{patterns:[{urlPattern:'*.glb*',requestStage:'Request'}]});
    await send('Page.navigate',{url:base});
    await until('document.querySelector(".hero") && document.querySelector(".hero [data-dice-viewer]")');
    for(let i=0;i<200&&!held.length;i++)await pause(50);
    assert.ok(held.length,'real model request intercepted');
    await t.test('initial loader releases the usable shell independently of 3D',async()=>{
    assert.equal(await ev('document.querySelectorAll("[data-initial-loader]").length'),1,'one shared initial loader is mounted');
    const firstPaint=await ev('(()=>{const probe=document.querySelector(".hero .dice-loader").cloneNode(true);probe.dataset.active="true";document.querySelector(".hero [data-dice-viewer]").append(probe);const opacity=getComputedStyle(probe).opacity;probe.remove();return opacity})()');
    assert.equal(firstPaint,'0','new indicators are hidden on their first frame');
    await until('document.querySelector("[data-initial-loader]")?.dataset.active==="false"');
    assert.equal(await ev('getComputedStyle(document.querySelector("[data-initial-loader]")).pointerEvents'),'none');
    assert.equal(await ev('document.querySelector(".hero [data-dice-viewer]").dataset.state'),'loading','global readiness is independent of 3D');
    assert.equal(await ev('document.querySelector(".hero .dice-loader").getAttribute("aria-valuenow")'),null,'no fabricated percentage');
    assert.equal(await ev('getComputedStyle(document.querySelector(".hero .dice-loader svg")).animationName'),'none','reduced motion is static');
    });
    await send('Network.setBlockedURLs',{urls:['*.glb*']});
    for(const requestId of held.splice(0))await send('Fetch.failRequest',{requestId,errorReason:'Failed'});
    await send('Fetch.disable');
    await until('document.querySelector(".hero [data-dice-viewer]").dataset.state==="fallback"');
    assert.equal(await ev('document.querySelector(".hero [data-dice-viewer]").getAttribute("aria-busy")'),'false');

    // Exercise the real media controller with dynamically inserted DOM and a delayed response.
    await send('Fetch.enable',{patterns:[{urlPattern:'*loading-probe*',requestStage:'Request'}]});
    await ev('window.probe=document.createElement("img");probe.alt="Loading test image";probe.width=200;probe.height=100;probe.src=new URL("loading-probe.svg",location.href);document.querySelector("main").prepend(probe)');
    await t.test('media tracks pending, ready, replacement and failure without layout jumps',async()=>{
    assert.equal(await ev('probe.dataset.mediaState'),'loading','new pending media is observed');
    assert.equal(await ev('probe.getAttribute("aria-busy")'),'true');
    const probeBox=await ev('JSON.stringify({w:probe.getBoundingClientRect().width,h:probe.getBoundingClientRect().height})');
    await until('getComputedStyle(probe).backgroundImage!=="none"');
    while(!held.length)await pause(30);
    await send('Fetch.fulfillRequest',{requestId:held.shift(),responseCode:200,responseHeaders:[{name:'Content-Type',value:'image/svg+xml'}],body:Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="200" height="100"><path fill="red" d="M0 0h200v100H0z"/></svg>').toString('base64')});
    await until('probe.dataset.mediaState==="ready"');
    assert.equal(await ev('probe.getAttribute("aria-busy")'),'false');
    assert.equal(await ev('JSON.stringify({w:probe.getBoundingClientRect().width,h:probe.getBoundingClientRect().height})'),probeBox,'placeholder reserves image geometry');
    await ev('probe.src=new URL("loading-probe-failed.svg",location.href)');
    await until('probe.dataset.mediaState==="refreshing"');
    while(!held.length)await pause(30);
    await send('Fetch.failRequest',{requestId:held.shift(),errorReason:'Failed'});
    await until('probe.dataset.mediaState==="fallback"');
    assert.equal(await ev('probe.getAttribute("aria-busy")'),'false');
    });

    await t.test('stalled visible media reaches fallback and can recover from a late real response',async()=>{
      await ev('window.timeoutEvents=0;window.lateProbe=document.createElement("img");lateProbe.width=200;lateProbe.height=100;lateProbe.alt="Stalled test image";lateProbe.addEventListener("error",()=>timeoutEvents++);lateProbe.src=new URL("loading-probe-stall.svg",location.href);document.querySelector("main").prepend(lateProbe)');
      await until('lateProbe.dataset.mediaState==="loading"');
      await until('lateProbe.dataset.mediaState==="fallback"');
      assert.equal(await ev('lateProbe.getAttribute("aria-busy")'),'false');
      assert.equal(await ev('timeoutEvents'),1,'one bounded timeout reuses the owner error path');
      assert.ok(held.length,'actual network response is still pending');
      await send('Fetch.fulfillRequest',{requestId:held.shift(),responseCode:200,responseHeaders:[{name:'Content-Type',value:'image/svg+xml'}],body:Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="200" height="100"/>').toString('base64')});
      await until('lateProbe.dataset.mediaState==="ready"');
      await ev('lateProbe.remove()');
    });
    for(const requestId of held.splice(0))await send('Fetch.failRequest',{requestId,errorReason:'Failed'});
    await ev('probe.remove()');await send('Fetch.disable');

    await t.test('all route shells use one initial loader without overflow',async()=>{
    await send('Network.setBlockedURLs',{urls:[]});
    for(const [width,height] of [[1440,1000],[390,844],[320,740]]){
      await send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:width<500});
      await send('Emulation.setTouchEmulationEnabled',{enabled:width<500});
      await send('Page.navigate',{url:new URL('catalog/',base).href});
      await until('document.querySelector("[data-initial-loader]")?.dataset.active==="false" && !!document.querySelector("main h1")');
      assert.ok(await ev('document.documentElement.scrollWidth<=innerWidth'),width+'px has no horizontal overflow');
    }
    const origin = await ev('performance.timeOrigin');
    await ev('document.querySelector("a[href*=contacts]").click()');
    await until('location.pathname.includes("contacts") && !!document.querySelector("main h1")');
    if (await ev('performance.timeOrigin') === origin) {
      assert.equal(await ev('document.querySelector("[data-initial-loader]").dataset.active'),'false','initial loader never restarts for client navigation');
    } else {
      await until('document.documentElement.dataset.shellReady==="true"');
    }
    assert.equal(await ev('getComputedStyle(document.querySelector("[data-initial-loader]")).visibility'),'hidden','contacts are usable');
    assert.deepEqual(errors,[]);
    });

    await t.test('a failed app bundle and disabled JavaScript leave the server-rendered UI visible',async()=>{
      await send('Network.setBlockedURLs',{urls:['*/_next/*.js*']});
      await send('Page.navigate',{url:new URL('catalog/',base).href});
      await until('document.readyState==="complete" && !!document.querySelector("[data-initial-loader]")');
      assert.equal(await ev('document.documentElement.dataset.shellReady'),'true');
      assert.equal(await ev('getComputedStyle(document.querySelector("[data-initial-loader]")).visibility'),'hidden','inline DOM readiness releases the curtain even without hydration');
      await send('Network.setBlockedURLs',{urls:[]});
      await send('Emulation.setScriptExecutionDisabled',{value:true});
      await send('Page.navigate',{url:new URL('catalog/',base).href});
      await until('document.readyState==="complete" && !!document.querySelector("main h1")');
      assert.equal(await ev('getComputedStyle(document.querySelector("[data-initial-loader]")).display'),'none','noscript preserves the usable server-rendered shell');
      await send('Emulation.setScriptExecutionDisabled',{value:false});
    });
  } finally {
    if(send)try{await send('Browser.close')}catch{}
    socket?.close();browser.kill();
    await pause(500);try{rmSync(profile,{recursive:true,force:true})}catch{}
  }
});
