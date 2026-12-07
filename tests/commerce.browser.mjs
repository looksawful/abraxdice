import test from 'node:test';
import assert from 'node:assert/strict';
import { createReadStream, existsSync, mkdtempSync, readFileSync, rmSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { extname, join, resolve, sep } from 'node:path';
import { spawn } from 'node:child_process';
import { stages, sceneCopy } from '../src/content/constructor.ts';
import { evaluationValue, cartTotal, waitForValue } from './browser-assertions.mjs';

// Run against a running dev server, static preview, or deployed project site.
// ABRAXDICE_TEST_URL=http://localhost:3000/ npm run test:navigation
async function localBase(t) {
  const root = resolve('out');
  assert.ok(existsSync(join(root, 'index.html')), 'Run npm run build before the browser test');
  const html = readFileSync(join(root, 'index.html'), 'utf8');
  const basePath = html.includes('/abraxdice/_next/') ? '/abraxdice' : '';
  const types = {
    '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml',
    '.woff2': 'font/woff2', '.webp': 'image/webp', '.png': 'image/png',
    '.jpg': 'image/jpeg', '.glb': 'model/gltf-binary', '.json': 'application/json',
  };
  const server = createServer((request, response) => {
    const pathname = new URL(request.url || '/', 'http://localhost').pathname;
    if (basePath && !pathname.startsWith(basePath + '/')) {
      response.writeHead(404).end();
      return;
    }
    const path = resolve(root, '.' + decodeURIComponent(pathname.slice(basePath.length)));
    if (path !== root && !path.startsWith(root + sep)) {
      response.writeHead(403).end();
      return;
    }
    try {
      const file = statSync(path).isDirectory() ? join(path, 'index.html') : path;
      response.writeHead(200, { 'Content-Type': types[extname(file)] || 'application/octet-stream' });
      createReadStream(file).pipe(response);
    } catch {
      response.writeHead(404).end();
    }
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(() => new Promise(resolve => server.close(resolve)));
  return 'http://127.0.0.1:' + server.address().port + basePath + '/';
}
const executable = process.env.CHROME_PATH || [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium',
].find(existsSync);
assert.ok(executable, 'Set CHROME_PATH to an installed Chrome/Chromium executable');
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));

test('abraxdice buyer journeys', { timeout: 180000 }, async t => {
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
    const pending = new Map(), exceptions = [];
    socket.onmessage = event => {
      const message = JSON.parse(event.data);
      if (message.id) {
        const call = pending.get(message.id);
        pending.delete(message.id);
        if (message.error) call.reject(new Error(JSON.stringify(message.error)));
        else call.resolve(message.result);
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
    const notice = '[aria-label="Использование cookies"]';
    const exists = selector => until('!!document.querySelector('+JSON.stringify(selector)+')');
    const absent = selector => until('!document.querySelector('+JSON.stringify(selector)+')');
    const viewport = (width,height=900) => send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false});
    async function open(route) {
      const url=new URL(route,base);
      await send('Page.navigate',{url:url.href});
      await until('location.pathname === '+JSON.stringify(url.pathname)+' && document.readyState !== "loading" && !!document.querySelector("h1")');
    }
    async function press(name,prefix=false) {
      const find = (name,prefix) => {
        const target=[...document.querySelectorAll('button,a,label,summary')].find(e=>{
          const label=(e.getAttribute('aria-label')||e.innerText||'').trim();
          return (prefix?label.startsWith(name):label===name) && !e.disabled && e.getBoundingClientRect().width > 0 && e.getBoundingClientRect().height > 0 && getComputedStyle(e).visibility!=='hidden';
        });
        if(!target)return false;
        const r=target.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2;
        if(target.contains(document.elementFromPoint(x,y)))return {x,y};
        target.scrollIntoView({block:'center',behavior:'instant'});
        return false;
      };
      let point=await until('('+find.toString()+')('+JSON.stringify(name)+','+prefix+')');
      await send('Input.dispatchMouseEvent',{type:'mouseMoved',...point});
      point=await until('('+find.toString()+')('+JSON.stringify(name)+','+prefix+')');
      await send('Input.dispatchMouseEvent',{type:'mousePressed',...point,button:'left',buttons:1,clickCount:1});
      await send('Input.dispatchMouseEvent',{type:'mouseReleased',...point,button:'left',buttons:0,clickCount:1});
    }
    async function fresh(width=1440) {
      await viewport(width);
      await send('Storage.clearDataForOrigin',{origin:new URL(base).origin,storageTypes:'local_storage'});
      await open('');
      await evaluate('sessionStorage.clear()');
      await exists(notice);
    }
    async function reset(width) {await fresh(width);await press('Принять');await absent(notice);}
    const total = () => cartTotal(evaluate, waitOptions);
    const cartLine = () => evaluate('document.querySelector("main article")?.innerText || document.querySelector("article")?.innerText || ""');
    const count = n => exists('a[aria-label="Корзина, товаров: '+n+'"]');
    const headingEmptyCart = () => until('document.querySelector("main .empty-state h2")?.textContent === "Пока ничего нет"');
    const atCart = () => until('location.pathname.endsWith("/cart/") && [...document.querySelectorAll("h2")].some(e=>e.textContent==="Итого")');
    const fits = () => evaluate('document.documentElement.scrollWidth <= innerWidth');
    await t.test('shared topbar appearance and genuine logo',async()=>{
      await reset(1440);
      const inspect=(root,selector)=>{
        const bar=root.querySelector(selector);
        if(!bar)return null;
        const logo=bar.querySelector('.topbar-brand img'),cart=bar.querySelector('.topbar-cart');
        if(!logo?.complete||!logo.naturalWidth||!cart)return null;
        const style=root.defaultView.getComputedStyle(bar),cs=root.defaultView.getComputedStyle(cart);
        return {font:style.fontFamily,size:style.fontSize,weight:style.fontWeight,color:style.color,background:style.backgroundColor,border:style.borderTopWidth,cartFont:cs.fontFamily,cartSize:cs.fontSize,cartWeight:cs.fontWeight,logo:logo.src.split('/').pop(),logoHeight:logo.getBoundingClientRect().height};
      };
      assert.equal(await evaluate('!!document.querySelector(".theme-toggle:not([hidden])")'),false,'theme button is hidden');
      const home=await until('('+inspect.toString()+')(document,".topbar")');
      const homeBackground=await evaluate('getComputedStyle(document.querySelector(".constructor-atmosphere")).backgroundImage');
      assert.match(homeBackground,/linear-gradient/);
      assert.equal(await evaluate('getComputedStyle(document.querySelector(".topbar")).opacity'), '1');
      assert.ok(home.logoHeight>=40);
      assert.equal(await evaluate('document.querySelector(".topbar-brand-name").textContent'),"abraxdice");
      assert.equal(await evaluate('!!document.querySelector(".site-aurora canvas")'),false);
      assert.equal(home.logo,'abraxdice-logo.svg');
      assert.equal(home.background,'rgba(0, 0, 0, 0)');
      await open('constructor/');
      const editor=await until('(()=>{const d=document.querySelector("iframe[data-constructor-scene]")?.contentDocument;return d&&('+inspect.toString()+')(d,".desktop-header")})()');
      assert.deepEqual(editor,home,'same appearance on both routes');
      assert.equal(await evaluate('document.querySelector("iframe[data-constructor-scene]").contentDocument.querySelector(".desktop-header .topbar-brand").getBoundingClientRect().height>=44'),true);
      assert.equal(await evaluate('(()=>{const d=document.querySelector("iframe[data-constructor-scene]").contentDocument;return d.defaultView.getComputedStyle(d.querySelector(".constructor-atmosphere")).backgroundImage})()'),homeBackground);
      await until('document.querySelector("iframe[data-constructor-scene]")?.contentDocument?.querySelector("button.topbar-brand")');
      await evaluate('document.querySelector("iframe[data-constructor-scene]").contentDocument.querySelector("button.topbar-brand").click()');
      await until('location.pathname === '+JSON.stringify(new URL(base).pathname));
      await open('constructor/');
      await until('document.querySelector("iframe[data-constructor-scene]")?.contentDocument?.querySelector("button.topbar-cart")');
      await evaluate('document.querySelector("iframe[data-constructor-scene]").contentDocument.querySelector("button.topbar-cart").click()');
      await until('location.pathname.endsWith("/cart/")');
      await open('constructor/');
      await viewport(390);
      await until('document.querySelector(".constructor-purchase .topbar-brand img")?.naturalWidth>0');
      assert.ok(await fits());
    });
    await t.test('approved palette and retired draft compatibility',async()=>{
      await reset(1440);
      assert.ok(await evaluate('document.body.innerText.includes("Выбирайте из 7 цветов")'));
      const names=[];
      for(let i=0;i<7;i++){
        names.push(await evaluate('document.querySelector(".hero-slider-controls span").textContent'));
        await press('Следующий кубик');
      }
      assert.equal(new Set(names).size,7);
      assert.deepEqual(names.sort(),['Бесцветный','Зелёный','Красный','Синий','Фиолетовый','Чёрный','Янтарный'].sort());
      await open('constructor/');
      const preview='document.querySelector("iframe[data-constructor-scene]")?.contentWindow?.preview';
      await until(preview+'?.configuration');
      await evaluate('(()=>{const draft='+preview+'.configuration;draft.style.bodyColor="water-blue";sessionStorage.setItem("abraxdice:set-draft:v2:create",JSON.stringify(draft));return true})()');
      await send('Page.reload');
      await until(preview+'?.configuration?.style?.bodyColor==="water-blue"');
      await delay(350);
      assert.equal(await evaluate(preview+'.configuration.style.bodyColor'),'water-blue');
      assert.deepEqual(await evaluate(preview+'.palette.map(c=>c[0]).sort()'),['amber','black','blue','clear','green','purple','red']);
      assert.equal(await evaluate('document.querySelector("iframe[data-constructor-scene]").contentDocument.querySelectorAll(".colors [aria-selected=true]").length'),0);
      assert.ok(await evaluate('document.querySelector(".constructor-purchase").innerText.includes("Этот цвет пока недоступен")'));
      assert.ok(await evaluate('document.querySelector(".constructor-purchase .button-fill").disabled'));
      await evaluate('document.querySelector("iframe[data-constructor-scene]").contentDocument.querySelector(\'.colors [data-copy="1"] [data-color="clear"]\').click()');
      await until(preview+'.configuration.style.bodyColor==="clear"');
      await until('!document.querySelector(".constructor-purchase .button-fill").disabled');
      assert.equal(await evaluate('JSON.parse(sessionStorage.getItem("abraxdice:set-draft:v2:create")).style.bodyColor'),'clear');
      await evaluate('sessionStorage.removeItem("abraxdice:set-draft:v2:create")');
    });
    await t.test('3D loader holds the layout, reveals the first frame and uses an image on failure',async()=>{
      await viewport(1440);
      await send('Network.enable');
      await send('Network.setCacheDisabled',{cacheDisabled:true});
      await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'no-preference'}]});
      const pending=[];
      const onPaused=event=>{
        const message=JSON.parse(event.data);
        if(message.method==='Fetch.requestPaused')pending.push(message.params.requestId);
      };
      socket.addEventListener('message',onPaused);
      const selector='.hero-object [data-model]';
      const box=()=>evaluate('(()=>{const r=document.querySelector('+JSON.stringify(selector)+').getBoundingClientRect();return [r.x,r.y,r.width,r.height]})()');
      try{
        await send('Fetch.enable',{patterns:[{urlPattern:'*/models/set-prototype/*.glb',requestStage:'Request'}]});
        await open('');
        for(let i=0;i<100&&!pending.length;i++)await delay(100);
        assert.ok(pending.length,'real model request intercepted');
        await until('document.querySelector(".hero-object [data-model]")?.dataset.state==="loading"');
        const before=await box();
        const loader=()=>evaluate('(()=>{const el=document.querySelector(".hero-object .dice-loader"),svg=el?.querySelector("svg");return el?{active:el.dataset.active,role:el.getAttribute("role"),value:el.getAttribute("aria-valuenow"),opacity:getComputedStyle(el).opacity,animation:svg&&getComputedStyle(svg).animationName,background:getComputedStyle(el,"::before").backgroundColor}:null})()');
        const loading=await loader();
        assert.ok(loading&&loading.active==='true'&&loading.role==='progressbar'&&loading.value===null&&loading.opacity==='1'&&loading.animation!=='none'&&loading.background==='rgba(0, 0, 0, 0)',JSON.stringify(loading));
        assert.equal(await evaluate('getComputedStyle(document.querySelector(".hero-object [data-model] canvas")).opacity'),'0');
        await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
        assert.equal((await loader()).animation,'none');
        await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'no-preference'}]});
        for(const requestId of pending.splice(0))await send('Fetch.continueRequest',{requestId});
        await send('Fetch.disable');
        await until('document.querySelector(".hero-object [data-model]")?.dataset.state==="ready"');
        await until('getComputedStyle(document.querySelector(".hero-object [data-model] canvas")).opacity==="1"&&getComputedStyle(document.querySelector(".hero-object .dice-loader")).visibility==="hidden"');
        assert.deepEqual(await box(),before);
        assert.equal((await loader()).active,'false');
        await viewport(390,844);
        await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
        await send('Network.setBlockedURLs',{urls:['*/models/set-prototype/*.glb']});
        await open('');
        await until('document.querySelector(".hero-object [data-model]")?.dataset.state==="fallback" && document.querySelector(".hero-object [data-model] img")?.naturalWidth>0');
        assert.equal((await loader()).active,'false');
        assert.equal(await evaluate('document.querySelector(".hero-object [data-model]").getAttribute("aria-busy")'),'false');
        assert.ok(await fits());
      }finally{
        for(const requestId of pending.splice(0))try{await send('Fetch.continueRequest',{requestId})}catch{}
        await send('Fetch.disable');
        socket.removeEventListener('message',onPaused);
        await send('Network.setBlockedURLs',{urls:[]});
        await send('Network.setCacheDisabled',{cacheDisabled:false});
        await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
      }
    });
    await t.test('public routes and real model assets load',async()=>{
      for(const route of ['', 'catalog/', 'constructor/', 'configure/', 'cart/', 'contacts/', 'delivery/', 'production/', 'product/?item=demo-2', 'terms/', 'cookies/', 'consent/']) {
        const response=await fetch(new URL(route,base));
        assert.equal(response.status,200,route);
        assert.ok((await response.text()).includes('<html'),route);
      }
      for(const shape of ['d4','d6','d8','d10','d12','d20','d00']) {
        const response=await fetch(new URL('models/cast/'+shape+'.glb',base));
        assert.equal(response.status,200,shape);
        assert.equal(Buffer.from(await response.arrayBuffer()).subarray(0,4).toString(),'glTF',shape);
      }
    });
    const heading = title => until('document.querySelector("h1")?.textContent.trim()==='+JSON.stringify(title));
    const frameExpr = expression => 'document.querySelector("iframe[data-constructor-scene]")?.contentWindow?.eval('+JSON.stringify(expression)+')';
    const frameEvaluate = expression => evaluate(frameExpr(expression));
    const frameUntil = expression => until(frameExpr(expression));
    const step = n => until('location.pathname.endsWith("/constructor/") && document.querySelector("[data-dice-set-constructor]")?.dataset.step==='+JSON.stringify(String(n))+' && document.querySelector("[data-dice-set-constructor]")?.dataset.ready==="true"');
    const key = async (name,code) => {
      await send('Input.dispatchKeyEvent',{type:'keyDown',key:name,code:name,windowsVirtualKeyCode:code});
      await send('Input.dispatchKeyEvent',{type:'keyUp',key:name,code:name,windowsVirtualKeyCode:code});
    };
    async function frameSelect(kind,id) {
      const selector={color:'.colors',shape:'.shape-options',font:'.font-options',ink:'.ink-options',filler:'.filler-options'}[kind];
      const root='document.querySelector('+JSON.stringify(selector)+')';
      await frameUntil(root+' && !'+root+'.closest("[inert]")');
      await frameEvaluate(root+'.focus({preventScroll:true})');
      const target=await frameEvaluate('Number('+root+'.querySelector("[role=option][data-'+kind+'='+id+']").dataset.index)');
      const selected=i=>root+'.querySelector('+JSON.stringify('[role=option][data-index="'+i+'"]')+')?.getAttribute("aria-selected")==="true"';
      await key('Home',36); await frameUntil(selected(0));
      const vertical=await frameEvaluate(root+'.getAttribute("aria-orientation")==="vertical"');
      for(let i=1;i<=target;i++){await key(vertical?'ArrowDown':'ArrowRight',vertical?40:39);await frameUntil(selected(i))}
    }
    const price = async () => Number((await evaluate('document.querySelector("[data-dice-set-constructor] strong[aria-live]").textContent')).replace(/\D/g,''));
    const accent = (color, ink) => until('document.documentElement.dataset.setColor==='+JSON.stringify(color)+' && document.documentElement.dataset.setInk==='+JSON.stringify(ink));
    const preview = async () => {
      await frameUntil('document.querySelector(".scene .die[data-load-state=ready]") || document.querySelector(".scene .die[data-load-state=fallback] img")?.complete');
      assert.ok(await fits());
    };
    await t.test('constructor response includes its copy before scripts run', async () => {
      const url = new URL('constructor-runtime/index.html', base).href;
      const copy = await evaluate('(async () => { const response = await fetch(' + JSON.stringify(url) + ');'
        + ' if (!response.ok) throw Error(response.status); const html = await response.text();'
        + ' const doc = new DOMParser().parseFromString(html, "text/html");'
        + ' return { title: doc.title, steps: doc.querySelector(".desktop-steps").getAttribute("aria-label"),'
        + ' labels: Array.from(doc.querySelectorAll("[data-stage-target]"), node => node.textContent),'
        + ' questions: Array.from(doc.querySelectorAll("#question > span[aria-hidden], #question > .color-question"), node => node.textContent) }; })()');
      assert.deepEqual(copy, {
        title: sceneCopy.title,
        steps: sceneCopy.steps,
        labels: stages.map(stage => stage.label),
        questions: stages.map(stage => stage.question),
      });
    });
    await t.test('constructor route uses the approved five-stage scene',async()=>{
      await reset(390);
      await open('constructor/');
      await until('document.querySelector("iframe[data-constructor-scene]")?.contentWindow?.preview?.dice.length===8');
      await until('document.querySelector("iframe[data-constructor-scene]").contentDocument.documentElement.dataset.modelsLoaded==="8"');
      assert.equal(await evaluate('document.querySelector("iframe[data-constructor-scene]").contentDocument.querySelectorAll(".scene canvas").length'),1);
      assert.match(await frameEvaluate('document.documentElement.dataset.renderPipeline'),/^(cinematic|original)$/);
      assert.equal(await frameEvaluate('!!document.querySelector("[data-render-controls]")'),false);
      const engraving = await frameEvaluate(`(() => {
        const die = window.preview.dice.find(d => d.shape === 'd20');
        const layers = [];
        die.cast.scene.traverse(node => {
          if (node.isMesh && node.visible) layers.push({
            transmission: node.material.transmission ?? 0,
            alphaPass: node.material.transparent,
            opacity: node.material.opacity,
            depthTest: node.material.depthTest,
            castsShadow: node.castShadow,
          });
        });
        return layers;
      })()`);
      assert.ok(engraving.some(layer => layer.transmission > 0), 'Resin still refracts the scene');
      assert.deepEqual(engraving.filter(layer => layer.transmission === 0), [{
        transmission: 0, alphaPass: true, opacity: 1, depthTest: true, castsShadow: false,
      }], 'Engraving stays solid and depth-tested without entering the transmission pass');
      assert.ok(await fits());
    });
    await t.test('distance fade and dim preserve the original dice silhouettes',async()=>{
      await viewport(1440);
      await send('Storage.clearDataForOrigin',{origin:new URL(base).origin,storageTypes:'local_storage'});
      await send('Page.navigate',{url:new URL('constructor-runtime/index.html?renderDebug=1',base).href});
      await until('document.documentElement.dataset.modelsLoaded==="8" && !!document.querySelector("[data-render-controls]")');
      const result=await evaluate(`(() => {
        const panel=document.querySelector('[data-render-controls]');
        const field=name=>panel.querySelector('[data-setting="'+name+'"]');
        const values={fade:Number(field('distanceFade').value),dim:Number(field('distanceDim').value),
          oldBlur:!!panel.querySelector('[data-setting="motion"],[data-setting="dof"],[data-setting="motionGain"],[data-setting="aperture"]')};
        if(document.documentElement.dataset.renderPipeline!=='cinematic')return values;
        const source=document.querySelector('.scene canvas');
        const canvas=document.createElement('canvas');canvas.width=source.width;canvas.height=source.height;
        const ctx=canvas.getContext('2d',{willReadFrequently:true});
        const capture=()=>{ctx.clearRect(0,0,canvas.width,canvas.height);ctx.drawImage(source,0,0);return ctx.getImageData(0,0,canvas.width,canvas.height).data};
        const toggle=(name,checked)=>{const control=field(name);control.checked=checked;control.dispatchEvent(new Event('input',{bubbles:true}))};
        toggle('bloom',false);toggle('distance',false);const original=capture();
        toggle('distance',true);const attenuated=capture();
        let faded=0,darkened=0,unchanged=0,ghost=0;
        for(let i=0;i<original.length;i+=4){
          const a=original[i+3],b=attenuated[i+3];
          if(a===0&&b>0)ghost++;
          if(a-b>4){
            faded++;
            if(original[i]+original[i+1]+original[i+2]>attenuated[i]+attenuated[i+1]+attenuated[i+2]+5)darkened++;
          }
          if(a>240&&a===b&&original[i]===attenuated[i]&&original[i+1]===attenuated[i+1]&&original[i+2]===attenuated[i+2])unchanged++;
        }
        return {...values,faded,darkened,unchanged,ghost};
      })()`);
      assert.equal(result.fade,.12);
      assert.equal(result.dim,.22);
      assert.equal(result.oldBlur,false);
      if(result.faded!==undefined){
        assert.ok(result.faded>10,'distant pixels actually fade');
        assert.ok(result.darkened>10,'distant pixels also darken');
        assert.ok(result.unchanged>10,'foreground remains unchanged');
        assert.equal(result.ghost,0,'distance attenuation never creates coverage outside the original silhouette');
      }
    });
    await t.test('legacy constructor links preserve step, preset, edit and fragment',async()=>{
      await reset(390);
      for(const query of ['?step=2&preset=demo-2#preview','?step=4&edit=missing-id']) {
        await send('Page.navigate',{url:new URL('configure/'+query,base).href});
        await until('location.pathname.endsWith("/constructor/") && location.search+location.hash==='+JSON.stringify(query));
        await step(Number(new URLSearchParams(query.split('#')[0]).get('step'))===4?5:2);
      }
    });
    await t.test('delivery route and legacy link',async()=>{
      await reset(390);
      await open('delivery/');
      await heading('Доставка');
      await exists('main .how-to-buy');
      await exists('main .delivery-info');
      await send('Page.navigate',{url:new URL('production/?source=legacy#delivery',base).href});
      await until('location.pathname.endsWith("/delivery/") && location.search+location.hash==="?source=legacy#delivery"');
      await heading('Доставка');
      assert.ok(await fits());
      await open('');
      await exists('main .benefits');
      await exists('main .ready-made-sets');
      await exists('main .how-to-buy');
      await exists('a[href$="/delivery/"]');
      assert.equal(await evaluate('Array.from(document.querySelectorAll("a[href]")).some(a=>new URL(a.href).pathname.endsWith("/production/"))'),false);
    });
    await t.test('catalog, product, quantity, reload, and honest checkout',async()=>{
      await reset(); await open('catalog/');
      await until('Array.from(document.querySelectorAll("a")).some(e=>e.getAttribute("aria-label")==="Открыть товар: Набор 02" && e.href.includes("item=demo-2"))');
      await press('Открыть товар: Набор 02'); await heading('Набор 02');
      await press('Фото 2'); await exists('button[aria-label="Фото 2"][aria-pressed=true]');
      await press('В корзину'); await atCart(); await count(1);
      assert.match(await cartLine(),/Набор из 7 кубиков/);
      assert.equal(await total(),700);
      await press('Увеличить количество наборов'); await count(2);
      assert.equal(await total(),1400);
      await send('Page.reload'); await atCart(); await count(2);
      assert.equal(await total(),1400);
      await press('Оформить заказ'); await heading('Оформление заказа');
      await exists('form#set-checkout');
      for(const field of ['name','email','phone','address']) await exists(`#set-checkout [name=${field}][required]`);
      await exists('#set-checkout input[type=checkbox][required]');
      await evaluate('document.querySelector("#set-checkout input[type=checkbox]").focus()');
      await send('Input.dispatchKeyEvent',{type:'rawKeyDown',key:' ',code:'Space',windowsVirtualKeyCode:32});
      await send('Input.dispatchKeyEvent',{type:'keyUp',key:' ',code:'Space',windowsVirtualKeyCode:32});
      await until('document.querySelector("#set-checkout input[type=checkbox]").checked');
      assert.ok(await evaluate('document.querySelector("button[form=set-checkout]").disabled'));
      assert.match(await evaluate('document.body.innerText'),/Приём заказов на сайте пока не открыт/);
      await press('Вернуться в корзину'); await heading('Корзина');
      await press('Уменьшить количество наборов'); await count(1);
      await press('Уменьшить количество наборов'); await count(0); await heading('Корзина');
      await until('document.body.innerText.includes("Пока ничего нет")');
    });
    await t.test('mobile set configuration, persisted style, price, editing and removal',async()=>{
      await reset(390); await open('constructor/'); await step(1);
      await frameUntil('window.preview?.dice.length===8');
      assert.equal(await frameEvaluate('document.querySelectorAll(".scene .die:not([hidden])").length'),7);
      await accent('red','gold');
      const themeColors = () => evaluate('(() => { const root = getComputedStyle(document.documentElement); return { background: getComputedStyle(document.body).backgroundColor, surface: (() => { const el = document.createElement("div"); el.style.backgroundColor = "var(--color-surface)"; document.body.append(el); const color = getComputedStyle(el).backgroundColor; el.remove(); return color; })(), aurora: root.getPropertyValue("--aurora-primary") }; })()');
      const redTheme=await themeColors();
      await frameSelect('color','blue');await accent('blue','gold');
      const blueTheme=await themeColors();
      assert.equal(blueTheme.background,redTheme.background);
      assert.equal(blueTheme.surface,redTheme.surface);
      assert.notEqual(blueTheme.aurora,redTheme.aurora);
      assert.equal(await price(),700);await preview();
      await press('Далее');await step(2);
      await frameUntil('window.preview.configuration.forms.d4==="crystal"');
      await frameSelect('shape','pyramid');await frameUntil('window.preview.configuration.forms.d4==="pyramid"');
      await press('Далее');await step(3);
      await frameSelect('font','avqest');await frameUntil('window.preview.font==="avqest"');
      await press('Далее');await step(4);
      await frameSelect('ink','silver');await accent('blue','silver');
      await press('Далее');await step(5);await frameSelect('filler','foil');
      await frameUntil('window.preview.configuration.style.filler==="foil"');
      await until('document.querySelector("[data-dice-set-constructor] strong[aria-live]")?.textContent.replace(/\\D/g,"")==="1400"');
      assert.equal(await price(),1400);assert.ok(await fits());
      await send('Page.reload');await step(5);await accent('blue','silver');
      await frameUntil('window.preview.configuration.style.filler==="foil" && window.preview.configuration.forms.d4==="pyramid"');
      assert.equal(await price(),1400);
      await press('В корзину');await atCart();await count(1);
      assert.match(await cartLine(),/Синий.*AvQest.*Серебро.*Поталь.*Пирамида/);
      assert.equal(await total(),1400);assert.ok(await fits());
      const originalId=await evaluate('document.querySelector("main article").dataset.cartId');
      await press('Изменить набор:',true);await step(1);
      await frameSelect('color','green');await accent('green','silver');
      for(let n=2;n<=5;n++){await press('Далее');await step(n)}
      await press('Сохранить изменения');await atCart();await count(1);
      assert.match(await cartLine(),/Зелёный.*AvQest.*Серебро.*Поталь.*Пирамида/);
      assert.equal(await evaluate('document.querySelector("main article").dataset.cartId'),originalId);
      assert.equal(await total(),1400);
      await send('Page.reload');await atCart();await count(1);await accent('green','silver');
      await press('Удалить набор:',true);await count(0);
      await until('document.body.innerText.includes("Пока ничего нет")');
      await send('Page.reload');await count(0);
      await until('document.body.innerText.includes("Пока ничего нет")');
    });
    await t.test('preset draft is session-scoped, survives reload and leaves the ready-made product unchanged',async()=>{
      await reset(390); await open('product/?item=demo-2'); await heading('Набор 02');
      assert.match(await evaluate('document.body.innerText'),/Наличие уточняется/);
      await press('Создать похожий набор'); await step(1); await accent('green','gold');
      await frameSelect('color','blue'); await accent('blue','gold');
      await send('Page.reload'); await step(1); await accent('blue','gold');
      await open('product/?item=demo-2'); await heading('Набор 02');
      assert.match(await evaluate('document.querySelector(".product-specs").innerText'),/Зелёный/);
      assert.match(await evaluate('document.querySelector(".product-specs").innerText'),/Кристалл/);
      await open('constructor/'); await step(1); await accent('red','gold');
      assert.equal(await evaluate('Object.keys(localStorage).some(key=>key.startsWith("abraxdice:set-draft"))'),false);
      assert.ok(await evaluate('Object.keys(sessionStorage).some(key=>key.startsWith("abraxdice:set-draft"))'));
    });
    await t.test('desktop set remains complete; responsive sizes fit',async()=>{
      await reset();await open('constructor/?step=2');await step(2);await preview();
      assert.equal(await frameEvaluate('window.preview.dice.length'),8);
      assert.equal(await frameEvaluate('document.querySelectorAll(".scene canvas").length'),1);
      await frameSelect('shape','pyramid');await frameUntil('window.preview.configuration.forms.d4==="pyramid"');
      for(const [w,h] of [[320,800],[390,844],[768,1024],[844,390],[1024,768],[1440,900]]){
        await viewport(w,h);await until('innerWidth==='+w);assert.ok(await fits(),w+'x'+h+': page overflows');
        assert.ok(await frameEvaluate('document.documentElement.scrollWidth<=innerWidth'),w+'x'+h+': scene overflows');
      }
      assert.equal(await evaluate('getComputedStyle(document.querySelector(".constructor-help")).display'), 'none');
      await viewport(390,844);
      await press('Как оформить индивидуальный заказ');await exists('details[open]');
      await viewport(1440,900);await open('constructor/?stage=5');await step(5);await preview();
      const beforeRandom=await frameEvaluate('window.preview.configuration.style.bodyColor');
      assert.ok(await evaluate('document.querySelector(".constructor-random").getBoundingClientRect().right < innerWidth/2 && document.querySelector(".constructor-purchase .button-fill").getBoundingClientRect().left > innerWidth/2'));
      await press('Случайный набор');
      await frameUntil('window.preview.configuration.style.bodyColor!=='+JSON.stringify(beforeRandom));
      await step(5);
      await viewport(390,844);
      assert.equal(await evaluate('getComputedStyle(document.querySelector(".constructor-random")).display'),'none');
      await viewport(1440,900);await open('constructor/?stage=4');await step(4);await preview();
      await frameSelect('ink','silver');
      await frameUntil('document.documentElement.dataset.setInk==="silver"');
      assert.notEqual(await frameEvaluate('getComputedStyle(document.documentElement).getPropertyValue("--color-accent").trim()'),await frameEvaluate('getComputedStyle(document.documentElement).getPropertyValue("--set-color").trim()'));
      assert.equal(await frameEvaluate('getComputedStyle(document.documentElement).getPropertyValue("--color-accent").trim()'),'#c4c8ce');
    });
    await t.test('mobile cookie notice and ignored legacy light theme',async()=>{
      await fresh(320);
      assert.equal(await evaluate('document.documentElement.dataset.theme'),'dark');
      assert.ok(await evaluate('(() => {const r=document.querySelector('+JSON.stringify(notice)+').getBoundingClientRect();return r.left>=0&&r.right<=innerWidth&&r.bottom<=innerHeight;})()'));
      await press('Узнать подробнее');await until('location.pathname.endsWith("/cookies/")');
      await press('Принять');await absent(notice);
      await viewport(1440);await open('catalog/');
      await absent('.theme-toggle');
      await evaluate('localStorage.setItem("abraxdice:theme","light")');
      await send('Page.reload');await until('document.documentElement.dataset.theme==="dark" && document.readyState!=="loading"');
      await evaluate('localStorage.setItem("abraxdice:theme","dark")');
      await send('Page.reload');await until('document.documentElement.dataset.theme==="dark" && document.readyState!=="loading"');
      assert.equal(await evaluate('!!document.querySelector('+JSON.stringify(notice)+')'),false);
    });
    await t.test('saved set cart migrates old shape names without importing old single dice',async()=>{
      await reset();
      const legacy = { id:'legacy-set', quantity:2, config:{ color:'clear', font:'avqest', ink:'silver', filler:'none', forms:{d4:'crystal',d6:'cube',d8:'standard',d10:'standard',d12:'standard',d20:'standard','d%':'standard'} } };
      await evaluate('localStorage.setItem("abraxdice:set-cart:v1", '+JSON.stringify(JSON.stringify([legacy]))+')');
      await evaluate('localStorage.setItem("rollform:cart:v1", "single-die-legacy")');
      await open('cart/'); await atCart(); await count(2);
      assert.equal(await total(),1400);
      assert.match(await cartLine(),/Пирамида/);
      await until('JSON.parse(localStorage.getItem("abraxdice:set-cart:v1"))?.[0]?.config?.schemaVersion === 2');
      assert.equal(await evaluate('JSON.parse(localStorage.getItem("abraxdice:set-cart:v1"))[0].config.forms.d8'),'octahedron');
      assert.equal(await evaluate('JSON.parse(localStorage.getItem("abraxdice:set-cart:v1"))[0].config.forms.d4'),'pyramid');
      await send('Page.reload'); await atCart(); await count(2);
      assert.match(await cartLine(),/Пирамида/);
      assert.equal(await total(),1400);
      assert.equal(await evaluate('localStorage.getItem("rollform:cart:v1")'),'single-die-legacy');
      await evaluate('localStorage.removeItem("rollform:cart:v1")');
    });
    const reloadDocument = async () => {
      await evaluate('window.__commerceBeforeReload = true');
      await send('Page.reload');
      await until('!window.__commerceBeforeReload && document.readyState !== "loading"');
    };
    for (const storage of ['sessionStorage','localStorage']) {
      await t.test(storage+' refusal preserves a set through the buyer journey',async()=>{
        await reset(390);
        const { identifier } = await send('Page.addScriptToEvaluateOnNewDocument',{source:`for (const method of ['getItem','setItem','removeItem','clear']) { const original = Storage.prototype[method]; Storage.prototype[method] = function(...args) { if (this === window.${storage}) throw new DOMException('Storage denied', 'SecurityError'); return original.apply(this,args) } }`});
        try {
          if (storage === 'localStorage') {
            await open('product/?item=demo-2'); await heading('Набор 02');
            await exists(notice); await press('Принять'); await absent(notice);
          } else {
            await open('constructor/'); await step(1);
            await frameSelect('color','blue'); await accent('blue','gold');
            await press('Далее'); await step(2);
            await press('Далее'); await step(3);
            await press('Далее'); await step(4);
            await press('Далее'); await step(5);
          }
          await press('В корзину'); await atCart(); await count(1);
          assert.equal(await total(),700);
          await press('Увеличить количество наборов'); await count(2);
          assert.equal(await total(),1400);
          await reloadDocument();
          await atCart(); await count(2); assert.equal(await total(),1400);
          if (storage === 'localStorage') {
            await until('document.querySelector("main [role=status]")?.textContent.includes("временная")');
          }
        } finally {
          await send('Page.removeScriptToEvaluateOnNewDocument',{identifier});
        }
      });
    }
    await t.test('a denied cart read cannot overwrite previously saved items',async()=>{
      await reset(390);
      const old = [{ id:'protected', quantity:2, config:{color:'red',font:'nova-flat',ink:'gold',filler:'none',d4Variant:0} }];
      const raw = JSON.stringify(old);
      await evaluate('localStorage.setItem("abraxdice:set-cart:v1", '+JSON.stringify(raw)+')');
      const {identifier} = await send('Page.addScriptToEvaluateOnNewDocument',{source:`const originalCartRead = Storage.prototype.getItem;
        window.readProtectedCart = () => originalCartRead.call(localStorage, 'abraxdice:set-cart:v1');
        Storage.prototype.getItem = function(key) { if(this === localStorage && key === 'abraxdice:set-cart:v1') throw new DOMException('Read denied','SecurityError'); return originalCartRead.call(this,key); };`});
      try {
        await open('cart/'); await heading('Корзина'); await headingEmptyCart();
        assert.equal(await evaluate('window.readProtectedCart()'),raw);
        await until('document.querySelector("main [role=status]")?.textContent.includes("временная")');
        await open('product/?item=demo-2'); await heading('Набор 02');
        await absent(notice);
        await press('В корзину'); await atCart(); await count(1);
        assert.equal(await total(),700);
        assert.equal(await evaluate('window.readProtectedCart()'),raw);
      } finally { await send('Page.removeScriptToEvaluateOnNewDocument',{identifier}); }
      // Recover normal access in the same tab: do not merge over the saved cart.
      await reloadDocument(); await atCart(); await count(1); assert.equal(await total(),700);
      assert.equal(await evaluate('localStorage.getItem("abraxdice:set-cart:v1")'),raw);
      // A new tab session restores the untouched persistent cart.
      await evaluate('sessionStorage.removeItem("abraxdice:set-cart:temporary:v1")');
      await reloadDocument(); await atCart(); await count(2); assert.equal(await total(),1400);
    });
    await t.test('a denied cart write uses a separate temporary cart without changing saved items',async()=>{
      await reset(390);
      const raw = JSON.stringify([{id:'protected-write',quantity:1,config:{color:'red',font:'nova-flat',ink:'gold',filler:'none',d4Variant:0}}]);
      await evaluate('localStorage.setItem("abraxdice:set-cart:v1", '+JSON.stringify(raw)+')');
      const {identifier} = await send('Page.addScriptToEvaluateOnNewDocument',{source:`const originalCartWrite = Storage.prototype.setItem;
        Storage.prototype.setItem = function(key,value) { if(this === localStorage && key === 'abraxdice:set-cart:v1') throw new DOMException('Write denied','QuotaExceededError'); return originalCartWrite.call(this,key,value); };`});
      try {
        await open('cart/'); await atCart(); await count(1); assert.equal(await total(),700);
        await press('Увеличить количество наборов'); await count(2); assert.equal(await total(),1400);
        await reloadDocument(); await atCart(); await count(2); assert.equal(await total(),1400);
        assert.equal(await evaluate('localStorage.getItem("abraxdice:set-cart:v1")'),raw);
      } finally { await send('Page.removeScriptToEvaluateOnNewDocument',{identifier}); }
    });
    await t.test('both stores denied: current document is usable but reload cannot restore the cart',async()=>{
      await reset(390);
      const {identifier} = await send('Page.addScriptToEvaluateOnNewDocument',{source:`for (const method of ['getItem','setItem','removeItem','clear']) Storage.prototype[method] = function() { throw new DOMException('Storage denied', 'SecurityError') };`});
      try {
        await open('catalog/'); await exists(notice); await press('Принять'); await absent(notice);
        await press('Добавить в корзину:',true); await count(1);
        await reloadDocument(); await exists(notice); await count(0);
        await open('cart/'); await headingEmptyCart(); await count(0);
        await until('document.querySelector("main [role=status]")?.textContent.includes("не сохранится")');
      } finally { await send('Page.removeScriptToEvaluateOnNewDocument',{identifier}); }
    });
    assert.deepEqual(exceptions,[]);
  } finally {
    if (socket) {
      try { await send('Browser.close'); } catch { /* Browser may have exited. */ }
      socket.close();
    }
    browser.kill();
    await delay(1000);
    // This directory was created uniquely by this test, never supplied by callers.
    try { rmSync(profile, { recursive: true, force: true }); } catch { /* Windows may still hold a profile lock. */ }
  }
});
