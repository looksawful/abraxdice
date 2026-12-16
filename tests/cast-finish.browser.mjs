import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,mkdtempSync,readFileSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawn} from 'node:child_process';
import {evaluationValue,waitForValue,localBase} from './browser-assertions.mjs';

const exe=process.env.CHROME_PATH||['C:/Program Files/Google/Chrome/Application/chrome.exe','/Applications/Google Chrome.app/Contents/MacOS/Google Chrome','/usr/bin/google-chrome','/usr/bin/chromium'].find(existsSync);
const delay=ms=>new Promise(r=>setTimeout(r,ms));
test('D6 renders a shared microfinish without replacing the approved resin optics', {timeout:120000},async t=>{
  const base=process.env.ABRAXDICE_TEST_URL||await localBase(t);
  const profile=mkdtempSync(join(tmpdir(),'abraxdice-finish-'));
  const browser=spawn(exe,['--headless=new','--remote-debugging-port=0','--user-data-dir='+profile,'--no-first-run','--disable-extensions',...(process.env.ABRAXDICE_HARDWARE_GPU?[]:['--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']),'about:blank'],{stdio:'ignore',windowsHide:true});
  let ws,send;
  try{
    const portFile=join(profile,'DevToolsActivePort');
    let port=0;
    for(let i=0;i<150&&!port;i++){
      try{port=Number(readFileSync(portFile,'utf8').split('\n')[0])}catch(e){if(!['ENOENT','EBUSY','EACCES'].includes(e.code))throw e;}
      if(!port)await delay(100);
    }
    assert.ok(port,'Chrome DevTools port is ready');
    const endpoint='http://127.0.0.1:'+port;
    const target=await (await fetch(endpoint+'/json/new?about:blank',{method:'PUT'})).json();
    ws=new WebSocket(target.webSocketDebuggerUrl);
    await new Promise((ok,bad)=>{ws.onopen=ok;ws.onerror=bad});
    let id=0;const calls=new Map(),errors=[];
    ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id){const f=calls.get(m.id);calls.delete(m.id);if(f)m.error?f.bad(Error(JSON.stringify(m.error))):f.ok(m.result)}else if(m.method==='Runtime.exceptionThrown')errors.push(m.params.exceptionDetails.exception?.description||m.params.exceptionDetails.text)};
    send=(method,params={})=>new Promise((ok,bad)=>{calls.set(++id,{ok,bad});ws.send(JSON.stringify({id,method,params}))});
    const ev=async expression=>evaluationValue(await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true}));
    const until=expression=>waitForValue(ev,expression,{attempts:200,check:()=>assert.deepEqual(errors,[])});
    await send('Page.enable');await send('Runtime.enable');
    await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
    await send('Emulation.setDeviceMetricsOverride',{width:1280,height:960,deviceScaleFactor:1,mobile:false});
    await send('Page.addScriptToEvaluateOnNewDocument',{source:[
      "window.finishShaders=[];window.finishErrors=[];",
      "const shaderSource=WebGL2RenderingContext.prototype.shaderSource;WebGL2RenderingContext.prototype.shaderSource=function(s,t){window.finishShaders.push(t);return shaderSource.call(this,s,t)};",
      "const err=console.error;console.error=(...args)=>{window.finishErrors.push(args.map(String).join(' '));err(...args)};"
    ].join('\n')});
    await send('Page.navigate',{url:new URL('constructor/?renderDebug',base).href});
    await until('document.querySelector(".constructor-scene")?.dataset.modelsLoaded==="8"');
    // DOF comparison in the same static scene, independent of bloom and grading.
    const dof=await ev(`(()=>{
      const panel=document.querySelector('[data-render-controls]'),src=document.querySelector('.scene canvas');
      if(!panel||!src||document.querySelector('.constructor-scene').dataset.renderPipeline!=='cinematic')return {supported:false};
      const canvas=document.createElement('canvas');canvas.width=src.width;canvas.height=src.height;
      const ctx=canvas.getContext('2d',{willReadFrequently:true});
      const toggle=(name,on)=>{const f=panel.querySelector('[data-setting="'+name+'"]');f.checked=on;f.dispatchEvent(new Event('input',{bubbles:true}))};
      const capture=()=>{ctx.clearRect(0,0,canvas.width,canvas.height);ctx.drawImage(src,0,0);return ctx.getImageData(0,0,canvas.width,canvas.height).data};
      toggle('adaptive',false);toggle('bloom',false);toggle('grade',false);toggle('distance',false);
      toggle('depthOfField',false);const a=capture();
      toggle('depthOfField',true);const b=capture();
      let changed=0,sharp=0,coverage=0,visible=0;
      for(let i=0;i<a.length;i+=4){
        const diff=Math.abs(a[i]-b[i])+Math.abs(a[i+1]-b[i+1])+Math.abs(a[i+2]-b[i+2]);
        if(a[i+3]>230){visible++;if(diff<=2&&Math.abs(a[i+3]-b[i+3])<=1)sharp++;}
        if(diff>6&&Math.max(a[i+3],b[i+3])>10)changed++;
        if(Math.abs(a[i+3]-b[i+3])>4)coverage++;
      }
      toggle('grade',true);toggle('bloom',true);toggle('distance',true);
      return {supported:true,changed,sharp,coverage,visible,shader:window.finishShaders.some(x=>x.includes('2.39996323')&&x.includes('sampleCount'))};
    })()`);
    assert.ok(dof.supported&&dof.shader,'depth-of-field pass compiled');
    assert.ok(dof.changed>10&&dof.sharp>10,'blur changes out-of-focus pixels, retaining sharp pixels: '+JSON.stringify(dof));
    assert.ok(dof.coverage>10,'defocused silhouettes have soft coverage');
    console.log('DOF',JSON.stringify(dof));
    const key=k=>ev('document.querySelector(".scene").dispatchEvent(new KeyboardEvent("keydown",{key:'+JSON.stringify(k)+',bubbles:true}))');
    await key('Enter');
    await until('document.querySelector(".constructor-scene")?.constructorDiagnostics.inspectPhase==="inspect"');
    for(let i=0;i<7;i++){
      if(await ev('(()=>{const d=document.querySelector(".constructor-scene").constructorDiagnostics;return d.dice[d.inspectIndex].shape==="d6"})()'))break;
      await key('ArrowRight');await until('document.querySelector(".constructor-scene")?.constructorDiagnostics.inspectPhase==="inspect"');
    }
    const result=await ev('(()=>{const d=document.querySelector(".constructor-scene").constructorDiagnostics;const a=d.dice[d.inspectIndex];document.querySelector(".screen").dataset.inspectMedia="false";return {shape:a.shape,quaternion:a.object.quaternion.toArray(),opacity:a.cast.bodyOpacity,graphics:document.querySelector(".constructor-scene").dataset.graphics,shaders:window.finishShaders.length,finish:window.finishShaders.some(x=>x.includes("uMicrofinish")&&x.includes("uCastPlanes")&&x.includes("normal = finishBaseNormal;")&&x.includes("material.roughness = finishBaseRoughness;")),ink:window.finishShaders.some(x=>x.includes("uMicrofinish")&&!x.includes("uCastPlanes")),cast:window.finishShaders.some(x=>x.includes("uCastPlanes")),errors:window.finishErrors.filter(x=>/shader|webgl/i.test(x))}})()');
    assert.equal(result.shape,'d6');assert.equal(result.opacity,0);assert.ok(result.cast);assert.deepEqual(result.errors,[]);
    const gpu=await ev('(()=>{const gl=document.querySelector(".scene canvas").getContext("webgl2"), ext=gl.getExtension("WEBGL_debug_renderer_info");return ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):"unavailable"})()');
    console.log(JSON.stringify({result,gpu}));
    if(process.env.ABRAXDICE_FINISH_SCREENSHOT){
      // The angled pose exposes three faces and specular reflections, unlike a face-on capture.
      await ev('(()=>{const d=document.querySelector(".constructor-scene").constructorDiagnostics;d.dice[d.inspectIndex].object.rotation.set(.35,.52,.09);document.querySelector("[data-setting=bloom]").dispatchEvent(new Event("input",{bubbles:true}))})()');
      if(process.env.ABRAXDICE_FINISH_NO_BLOOM)await ev('(()=>{const el=document.querySelector("[data-setting=bloom]");el.checked=false;el.dispatchEvent(new Event("input",{bubbles:true}))})()');
      await delay(300);
      const rect=await ev('(()=>{const r=document.querySelector(".scene").getBoundingClientRect();return {x:Math.max(0,r.x),y:Math.max(0,r.y),width:Math.min(innerWidth,r.right)-Math.max(0,r.x),height:Math.min(innerHeight,r.bottom)-Math.max(0,r.y),scale:1}})()');
      const screenshot=await send('Page.captureScreenshot',{format:'png',clip:rect});
      writeFileSync(process.env.ABRAXDICE_FINISH_SCREENSHOT,Buffer.from(screenshot.data,'base64'));
    }
    assert.ok(result.finish,'resin microfinish restores the original normal and roughness before transmission');
    assert.ok(result.ink,'ink microfinish compiled');
    assert.ok(await ev('window.finishShaders.some(x=>x.includes("castTransmissionBackground")&&x.includes("uCastPlanes"))'),'transparent transmission samples the studio, not the white framebuffer clear');
    assert.deepEqual(errors,[]);
    // The homepage must use the same optical pipeline, not the old direct renderer.
    for(const viewport of [{width:1280,height:960,deviceScaleFactor:1,mobile:false},{width:390,height:844,deviceScaleFactor:2,mobile:true}]){
      await send('Emulation.setDeviceMetricsOverride',viewport);
      await send('Page.navigate',{url:new URL('./',base).href});
      await until('document.querySelector("[data-hero-orbit]")?.dataset.state==="ready"');
      const home=await ev('(()=>({shader:window.finishShaders.some(x=>x.includes("2.39996323")&&x.includes("sampleCount")),cast:window.finishShaders.some(x=>x.includes("castTransmissionBackground")),errors:window.finishErrors.filter(x=>/shader|webgl/i.test(x)),maps:performance.getEntriesByType("resource").filter(x=>x.name.includes("/materials/cast-v1/")).map(x=>x.name),width:document.querySelector("[data-hero-orbit] canvas")?.width}))()');
      assert.ok(home.shader&&home.cast,'homepage uses shared DOF and resin shader: '+JSON.stringify(home));
      assert.deepEqual(home.errors,[]);
      assert.equal(new Set(home.maps).size,4,'shared texture set');
      assert.ok(home.maps.every(x=>x.includes('/mobile/')===viewport.mobile),'correct texture resolution');
      console.log('HERO',JSON.stringify({viewport:viewport.width,...home}));
      if(process.env.ABRAXDICE_HERO_SCREENSHOT&&!viewport.mobile){
        const rect=await ev('(()=>{const r=document.querySelector("[data-hero-orbit]").getBoundingClientRect();return {x:Math.max(0,r.x),y:Math.max(0,r.y),width:Math.min(innerWidth,r.right)-Math.max(0,r.x),height:Math.min(innerHeight,r.bottom)-Math.max(0,r.y),scale:1}})()');
        const screenshot=await send('Page.captureScreenshot',{format:'png',clip:rect});
        writeFileSync(process.env.ABRAXDICE_HERO_SCREENSHOT,Buffer.from(screenshot.data,'base64'));
      }
    }
    assert.deepEqual(errors,[]);
  }finally{if(ws){try{await Promise.race([send('Browser.close'),delay(1000)])}catch{}ws.close()}browser.kill();await delay(700);try{rmSync(profile,{recursive:true,force:true})}catch{}}
});
