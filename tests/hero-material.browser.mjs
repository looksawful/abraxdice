import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawn } from 'node:child_process';
import { SET_ACCENT_KEY } from '../src/lib/setPrototype.ts';
import { evaluationValue, waitForValue, localBase } from './browser-assertions.mjs';

// Run against a running dev server, static preview, or deployed project site.
// ABRAXDICE_TEST_URL=http://localhost:3000/ node --test tests/hero-material.browser.mjs
const executable = process.env.CHROME_PATH || [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium',
].find(existsSync);
assert.ok(executable, 'Set CHROME_PATH to an installed Chrome/Chromium executable');
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));

test('Hero uses cast optics and studio lighting without changing its lifecycle', { timeout: 300000 }, async t => {
  const base = process.env.ABRAXDICE_TEST_URL || await localBase(t);
  const profile = mkdtempSync(join(tmpdir(), 'abraxdice-navigation-'));
  const browser = spawn(executable, [
    ...(process.env.DISPLAY ? ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader'] : ['--headless=new', '--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader']),
    '--remote-debugging-port=0', '--user-data-dir=' + profile,
    '--no-first-run', '--no-default-browser-check', '--disable-extensions', 'about:blank',
  ], { windowsHide: true, stdio: 'ignore' });
  let socket, send;
  try {
    const activePort = join(profile, 'DevToolsActivePort');
    let port;
    for (let i = 0; i < 150 && !port; i++) {
      try { port = Number(readFileSync(activePort, 'utf8').split('\n')[0]); }
      catch (error) { if (!['EBUSY','ENOENT','EPERM'].includes(error.code)) throw error; }
      if (!port) await delay(100);
    }
    assert.ok(port,'Chrome DevTools port is available');
    const target = await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' })).json();
    socket = new WebSocket(target.webSocketDebuggerUrl);
    await new Promise((resolve, reject) => { socket.onopen = resolve; socket.onerror = reject; });
    let sequence = 0;
    const pending = new Map(), exceptions = [], requests = [];

    socket.onmessage = event => {
      const message = JSON.parse(event.data);
      if (message.id) {
        const call = pending.get(message.id);
        pending.delete(message.id);
        if (message.error) call.reject(new Error(JSON.stringify(message.error)));
        else call.resolve(message.result);
      } else if (message.method === 'Network.requestWillBeSent') {
        requests.push(message.params.request.url);
      } else if (message.method === 'Runtime.exceptionThrown') {
        const error = message.params.exceptionDetails;
        exceptions.push(error.exception?.description || error.text);
      }
    };
    send = (method, params = {}) => new Promise((resolve, reject) => {
      const id = ++sequence;
      pending.set(id, { resolve, reject });
      socket.send(JSON.stringify({ id, method, params }));
    });
    const evaluate = async expression => {
      const result = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
      return evaluationValue(result);
    };
    const waitOptions = {
      check: () => { if (exceptions.length) assert.fail(exceptions.join('\n')); },
      onTimeout: async () => ' at ' + await evaluate('location.href + " | " + document.querySelector("h1")?.textContent'),
    };
    const until = expression => waitForValue(evaluate, expression, waitOptions);
    await send('Page.enable');
    await send('Runtime.enable');
    await send('Emulation.setEmulatedMedia', {features:[{name:'prefers-reduced-motion',value:'reduce'}]});
    await send('Network.enable');
    await send('Page.addScriptToEvaluateOnNewDocument', { source: `
      window.heroShaders=[];
      window.heroDraws=0;
      window.heroUniforms={};
      window.heroFrames=[];
      let frameTime=null;
      const raf=window.requestAnimationFrame;
      window.requestAnimationFrame=callback=>raf.call(window,time=>{frameTime=time;try{callback(time)}finally{frameTime=null}});
      for(const API of [WebGLRenderingContext,WebGL2RenderingContext]){
        const locations=new WeakMap();
        const locate=API.prototype.getUniformLocation;
        API.prototype.getUniformLocation=function(program,name){const location=locate.call(this,program,name);if(location)locations.set(location,name);return location};
        const uniform=API.prototype.uniform3f;
        API.prototype.uniform3f=function(location,...values){
          if(this.canvas.closest('[data-hero-orbit]'))window.heroUniforms[locations.get(location)]=values;
          return uniform.call(this,location,...values);
        };
        const source=API.prototype.shaderSource;
        API.prototype.shaderSource=function(shader,text){
          if(this.canvas.closest('[data-hero-orbit]'))window.heroShaders.push(text);
          return source.call(this,shader,text);
        };
        const draw=API.prototype.drawElements;
        API.prototype.drawElements=function(...args){
          if(this.canvas.closest('[data-hero-orbit]')){
            window.heroDraws++;
            if(frameTime!==null&&window.heroFrames.at(-1)!==frameTime)window.heroFrames.push(frameTime);
          }
          return draw.apply(this,args);
        };
      }
    ` });
    await send('Emulation.setDeviceMetricsOverride',{width:1440,height:1000,deviceScaleFactor:1,mobile:false});
    await send('Page.navigate',{url:base});
    await until('document.querySelector("[data-hero-orbit]")?.dataset.state === "ready"');
    assert.ok(requests.some(url=>url.includes('/environments/catalog-rim.hdr')), 'Hero loads the approved HDRI');
    assert.ok(await evaluate('heroShaders.some(source=>source.includes("uniform vec4 uCastPlanes"))'), 'Hero compiles the cast optical shader');
    assert.equal(await evaluate('document.querySelectorAll("[data-hero-orbit] canvas").length'),1);
    const draws=await evaluate('heroDraws');
    await delay(350);
    assert.equal(await evaluate('heroDraws'),draws,'reduced motion stops continuous rendering');
    await evaluate('window.heroCanvas=document.querySelector("[data-hero-orbit] canvas");document.querySelector(".hero-thumb[data-set-color=green]").click()');
    await until('document.querySelector(".hero").dataset.setColor === "green"');
    assert.ok(await evaluate('heroCanvas===document.querySelector("[data-hero-orbit] canvas")'),'color keeps the renderer');
    assert.ok(await evaluate('heroDraws>'+draws),'color repaints the still scene');
    const dye=await evaluate('heroUniforms.uDyeDensity');
    const gold=await send('Page.captureScreenshot',{format:'png'});
    const beforeInk=await evaluate('heroDraws');
    await evaluate('localStorage.setItem('+JSON.stringify(SET_ACCENT_KEY)+',"green:silver");window.dispatchEvent(new StorageEvent("storage",{key:'+JSON.stringify(SET_ACCENT_KEY)+',storageArea:localStorage}))');
    await until('heroDraws>'+beforeInk);
    assert.deepEqual(await evaluate('heroUniforms.uDyeDensity'),dye,'ink does not change body absorption');
    assert.equal(await evaluate('document.querySelector(".hero").dataset.setColor'),'green','ink preserves the body selection');
    const silver=await send('Page.captureScreenshot',{format:'png'});
    assert.notEqual(silver.data,gold.data,'silver ink repaints the still image');
    assert.ok(await evaluate('heroCanvas===document.querySelector("[data-hero-orbit] canvas")'));
    if(process.env.ABRAXDICE_HERO_SCREENSHOT)writeFileSync(process.env.ABRAXDICE_HERO_SCREENSHOT,Buffer.from(silver.data,'base64'));
    await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'no-preference'}]});
    await until('heroFrames.length>=4');
    const times=await evaluate('heroFrames');
    for(let i=1;i<times.length;i++)assert.ok(times[i]-times[i-1]>=1000/30-2.1,'Hero respects its 30 fps cap');
    await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
    await evaluate('heroCanvas.dispatchEvent(new Event("webglcontextlost",{cancelable:true}))');
    await until('document.querySelector("[data-hero-orbit]")?.dataset.state === "fallback"');
    assert.equal(await evaluate('document.querySelectorAll("[data-hero-orbit] canvas").length'),0,'lost context removes the renderer');
    assert.equal(await evaluate('document.querySelectorAll("[data-hero-orbit] img").length'),7,'all seven fallback dice remain');
    const stopped=await evaluate('heroDraws');
    await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'no-preference'}]});
    await delay(350);
    assert.equal(await evaluate('heroDraws'),stopped,'disposed renderer stays stopped after media changes');
    assert.deepEqual(exceptions,[]);
  } finally {
    if (socket) {
      try { await Promise.race([send('Browser.close'),delay(1000)]); } catch { /* Browser may have exited. */ }
      socket.close();
    }
    browser.kill();
    await delay(1000);
    // This directory was created uniquely by this test, never supplied by callers.
    try { rmSync(profile, { recursive: true, force: true }); } catch { /* Windows may still hold a profile lock. */ }
  }
});
