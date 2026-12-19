import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawn } from 'node:child_process';
import { stages, sceneCopy, constructorCopy } from '../src/content/constructor.ts';
import { siteTitle } from '../src/content/common.ts';
import { mediaForSet } from '../src/lib/catalogMedia.ts';
import { evaluationValue, cartTotal, waitForValue, localBase, createBrowserCaseFilter } from './browser-assertions.mjs';

// Run against a running dev server, static preview, or deployed project site.
// ABRAXDICE_TEST_URL=http://localhost:3000/ npm run test:navigation
const executable = process.env.CHROME_PATH || [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium',
].find(existsSync);
assert.ok(executable, 'Set CHROME_PATH to an installed Chrome/Chromium executable');
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));

test('abraxdice buyer journeys', { timeout: 600000 }, async t => {
  const selected = createBrowserCaseFilter({ pattern: process.env.ABRAXDICE_TEST_CASE, shard: process.env.ABRAXDICE_TEST_SHARD });
  const journey = (name, body) => t.test(name, { skip: !selected(name) }, body);
  const base = process.env.ABRAXDICE_TEST_URL || await localBase(t);
  const pagesReview = new URL(base).pathname === '/abraxdice/';
  const orderContact = pagesReview ? '[data-review-contact][aria-disabled="true"]' : 'a[href="https://t.me/abrax_mgmt"]';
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
    const heroColor = () => evaluate('document.querySelector(".hero")?.dataset.setColor');
    async function fakeHeroClock() {
      const source = `(() => {
        const original = window.setInterval;
        window.setInterval = function (callback, period, ...args) {
          if (period === 6000 && typeof callback === 'function') window.tickHeroPalette = callback;
          return original.call(this, callback, period === 6000 ? 60000 : period, ...args);
        };
      })()`;
      const {identifier} = await send('Page.addScriptToEvaluateOnNewDocument', {source});
      return () => send('Page.removeScriptToEvaluateOnNewDocument', {identifier});
    }
    const stepHero = async color => {
      await until('typeof window.tickHeroPalette === "function"');
      await evaluate('window.tickHeroPalette(); true');
      await until('document.querySelector(".hero")?.dataset.setColor === '+JSON.stringify(color));
    };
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
    async function dismissNotice() {
      await exists(notice);
      await press('Понятно');
    }
    async function reset(width) {await fresh(width);await dismissNotice();await absent(notice);}
    const total = () => cartTotal(evaluate, waitOptions);
    const cartLine = () => evaluate('document.querySelector("main article")?.innerText || document.querySelector("article")?.innerText || ""');
    const count = n => exists('a[aria-label="Корзина, товаров: '+n+'"]');
    const headingEmptyCart = () => until('document.querySelector("main .empty-state h2")?.textContent === "Пока ничего нет"');
    const atCart = () => until('location.pathname.endsWith("/cart/") && [...document.querySelectorAll("h2")].some(e=>e.textContent==="Итого без доставки")');
    const fits = () => evaluate('document.documentElement.scrollWidth <= innerWidth');

    const heading = title => until('document.querySelector("h1")?.textContent.trim()==='+JSON.stringify(title));

    await journey('Hero dice focus, inspection and hold use the live canvas',async()=>{
      const selector='.hero-object [data-hero-orbit]';
      const root='document.querySelector('+JSON.stringify(selector)+')';
      const {poseAt,CAMERA_HALF_SPAN}=await import('../src/lib/diceMotion.ts');
      const point=async phase=>{
        const pose=poseAt('ribbon',phase,5);
        const box=await evaluate('(()=>{const r=document.querySelector(".hero-object canvas").getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height}})()');
        return {x:box.x+(0.5+pose.screenX/(2*CAMERA_HALF_SPAN))*box.w,y:box.y+(0.5+pose.screenY/(2*CAMERA_HALF_SPAN))*box.h};
      };
      for(const width of [1440,390]){
        await reset(width);await until(root+'?.dataset.state==="ready"');
        const touch=width===390;
        await send('Emulation.setTouchEmulationEnabled',{enabled:touch});
        const down=async p=>{
          if(touch)return send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[p]});
          await send('Input.dispatchMouseEvent',{type:'mouseMoved',...p});
          await send('Input.dispatchMouseEvent',{type:'mousePressed',...p,button:'left',buttons:1,clickCount:1});
        };
        const up=p=>touch?send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]}):send('Input.dispatchMouseEvent',{type:'mouseReleased',...p,button:'left',buttons:0,clickCount:1});
        let p=await point(.34);await down(p);await up(p);
        await until(root+'?.dataset.focusDie==="d20"');
        await delay(350);p=await point(0);
        // Submit a real double click/tap as a burst so CDP round trips do not
        // artificially stretch the 320 ms gesture interval on software rendering.
        const time=Date.now()/1000;
        if(touch){
          await Promise.all([
            send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[p],timestamp:time}),
            send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[],timestamp:time+.03}),
            send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[p],timestamp:time+.14}),
            send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[],timestamp:time+.17}),
          ]);
        }else{
          await send('Input.dispatchMouseEvent',{type:'mouseMoved',...p});
          await Promise.all([
            send('Input.dispatchMouseEvent',{type:'mousePressed',...p,button:'left',buttons:1,clickCount:1,timestamp:time}),
            send('Input.dispatchMouseEvent',{type:'mouseReleased',...p,button:'left',buttons:0,clickCount:1,timestamp:time+.03}),
            send('Input.dispatchMouseEvent',{type:'mousePressed',...p,button:'left',buttons:1,clickCount:2,timestamp:time+.14}),
            send('Input.dispatchMouseEvent',{type:'mouseReleased',...p,button:'left',buttons:0,clickCount:2,timestamp:time+.17}),
          ]);
        }
        await until(root+'?.dataset.inspect==="inspect"');
        await exists('[data-hero-inspector="d20"]');
        assert.equal(await evaluate('document.querySelectorAll(".hero-object canvas").length'),1);
        assert.equal(await evaluate('getComputedStyle(document.querySelector(".hero-action")).visibility'),'hidden');
        assert.ok(await fits());
        await send('Emulation.setTouchEmulationEnabled',{enabled:false});
        await press('Закрыть изучение кубика');
        await until(root+'?.dataset.inspect==="group"');
        assert.equal(await evaluate('getComputedStyle(document.querySelector(".hero-action")).visibility'),'visible');
        await send('Emulation.setTouchEmulationEnabled',{enabled:touch});
        await delay(350);p=await point(0);await down(p);await delay(280);
        await until(root+'?.dataset.grab==="true"');
        const moved={x:p.x+18,y:p.y};
        if(touch)await send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[moved]});
        else await send('Input.dispatchMouseEvent',{type:'mouseMoved',...moved,buttons:1});
        await up(moved);
        await until(root+'?.dataset.grab==="false"');
        assert.equal(await evaluate('document.querySelectorAll(".hero-object canvas").length'),1);
        assert.match(await evaluate('getComputedStyle(document.querySelector(".hero-object canvas")).touchAction'),/pan-y/);
        await send('Emulation.setTouchEmulationEnabled',{enabled:false});
      }
      await reset(1440);await until(root+'?.dataset.state==="ready"');
      await until('document.querySelector(".grainient-atmosphere")?.dataset.state==="ready"');
      await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'no-preference'}]});
      await evaluate('document.querySelector(".hero-object canvas").focus();true');
      const key=async (key,code)=>{await send('Input.dispatchKeyEvent',{type:'rawKeyDown',key,code:key,windowsVirtualKeyCode:code});await send('Input.dispatchKeyEvent',{type:'keyUp',key,code:key,windowsVirtualKeyCode:code})};
      await key('Enter',13);await until(root+'?.dataset.inspect==="inspect"');
      await delay(250);
      const atmosphere=()=>evaluate('(()=>{const gl=document.querySelector(".grainient-atmosphere").getContext("webgl2"),p=gl.getParameter(gl.CURRENT_PROGRAM);return gl.getUniform(p,gl.getUniformLocation(p,"iTime"))})()');
      const frozen=await atmosphere();await delay(350);assert.equal(await atmosphere(),frozen);
      await key('ArrowRight',39);await until(root+'?.dataset.inspect==="inspect"');
      await exists('[data-hero-inspector="d%"]');
      await key('Escape',27);await until(root+'?.dataset.inspect==="group"');
      await until('!document.querySelector("[data-hero-inspector]")');
      await until('(()=>{const gl=document.querySelector(".grainient-atmosphere").getContext("webgl2"),p=gl.getParameter(gl.CURRENT_PROGRAM);return Math.abs(gl.getUniform(p,gl.getUniformLocation(p,"iTime"))-'+frozen+')>.001})()');
      await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
    });
    await journey('Hero inspector keeps a photo reel, responsive CTAs and an Escape exit',async()=>{
      const inspector='[data-hero-inspector]';
      const key=async (key,code)=>{for(const type of ['rawKeyDown','keyUp'])await send('Input.dispatchKeyEvent',{type,key,code:key,windowsVirtualKeyCode:code})};
      for(const width of [1440,768,390,320]){
        await reset(width);
        await until('document.querySelector("[data-hero-orbit]")?.dataset.state==="ready"');
        await evaluate('document.querySelector(".hero-object canvas").focus()');
        await key('Enter',13);await exists(inspector);
        await until('document.querySelector("[data-hero-inspector] .inspect-thumbs")?.childElementCount>0');
        const result=await evaluate(`(()=>{
          const root=document.querySelector('[data-hero-inspector]'),h=root.querySelector('h2'),
            canvas=root.parentElement.querySelector('canvas'),scene=canvas.getBoundingClientRect(),
            x=scene.left+scene.width/2,y=scene.top+scene.height/2,clearance=scene.width*.4,
            isWide=root.clientWidth>=928&&root.clientHeight>=448,
            close=root.querySelector('header button').getBoundingClientRect(),
            icon=root.querySelector('header button svg').getBoundingClientRect(),
            photos=root.querySelector('.inspect-thumbs'),grid=photos.getBoundingClientRect(),
            copy=root.querySelector('.inspect-media-copy').getBoundingClientRect(),
            build=root.querySelector('[data-inspect-build]'),buy=root.querySelector('[data-inspect-buy]');
          return {die:root.dataset.heroInspector,title:h.textContent,close:close.width,
            glyphCenter:[(icon.left+icon.right-close.left-close.right)/2,(icon.top+icon.bottom-close.top-close.bottom)/2],
            gradient:getComputedStyle(root,'::before').backgroundImage,overflow:photos.scrollWidth>photos.clientWidth,
            oneRow:[...photos.children].every(item=>item.offsetTop===photos.firstElementChild.offsetTop),
            count:photos.childElementCount,narrow:grid.width<root.clientWidth*.9,bar:getComputedStyle(photos).scrollbarWidth,
            mask:getComputedStyle(photos).maskImage,
            buttonsFit:[build,buy].every(button=>button.scrollWidth<=button.clientWidth&&getComputedStyle(button).whiteSpace==='nowrap'),
            desktopSplit:grid.right<=x-clearance&&copy.left>=x+clearance&&Math.abs(grid.top+grid.height/2-y)<2&&Math.abs(copy.top+copy.height/2-y)<2&&build.getBoundingClientRect().top>grid.bottom&&buy.getBoundingClientRect().top>copy.bottom&&Math.abs(build.getBoundingClientRect().top-buy.getBoundingClientRect().top)<2&&Math.abs(build.getBoundingClientRect().bottom-buy.getBoundingClientRect().bottom)<2,
            mobileStack:copy.bottom<=grid.top&&copy.top>=y+clearance-1,
            canRotate:document.elementFromPoint(x,y)===canvas,isWide,
            build:build.getAttribute('href'),buy:buy.getAttribute('href'),
            actionsGap:Math.max(
              buy.getBoundingClientRect().left-build.getBoundingClientRect().right,
              buy.getBoundingClientRect().top-build.getBoundingClientRect().bottom),
            details:!!root.querySelector('details')};
        })()`);
        assert.equal(result.title,result.die.toUpperCase());
        assert.ok(result.close>=48&&result.glyphCenter.every(value=>Math.abs(value)<1),JSON.stringify(result));
        assert.match(result.gradient,/linear-gradient/);
        assert.ok(result.oneRow&&result.narrow&&result.count<=5&&result.bar==='none'&&result.buttonsFit&&!result.details,JSON.stringify(result));
        if(result.overflow) assert.match(result.mask,/(?:transparent|rgba\(0, 0, 0, 0\)), .* [1-9][0-9.]*px, .* calc\(100% - [1-9][0-9.]*px\), (?:transparent|rgba\(0, 0, 0, 0\))/);
        if(result.isWide)assert.match(result.gradient,/linear-gradient\(to left/);
        assert.ok((result.isWide?result.desktopSplit:result.mobileStack)&&result.canRotate,JSON.stringify(result));
        assert.ok(result.actionsGap>=6,JSON.stringify(result));
        assert.match(result.build,/\/constructor.*heroAccent=/);
        assert.match(result.buy,/\/(product\/?\?item=|catalog)/);
        if(width===1440&&result.overflow){
          await evaluate('(()=>{const reel=document.querySelector("[data-hero-inspector] .inspect-thumbs");reel.scrollLeft=reel.clientWidth})()');
          await until('document.querySelector("[data-hero-inspector] .inspect-thumbs")?.dataset.canScrollStart==="true"');
        }
        await evaluate('(()=>{const button=document.querySelector("[data-hero-inspector] .inspect-thumb:not([disabled])");button.focus();button.click()})()');
        await until('document.querySelector("[data-hero-inspector] .inspect-media-dialog")?.open&&document.querySelector(".inspect-media-stage img")?.naturalWidth>0');
        const lightbox=await evaluate(`(()=>{
          const d=document.querySelector('.inspect-media-dialog'),c=d.querySelector('button'),m=d.querySelector('img'),
            r=d.getBoundingClientRect(),x=c.getBoundingClientRect(),i=m.getBoundingClientRect(),css=getComputedStyle(d);
          return {transparent:css.backgroundColor==='rgba(0, 0, 0, 0)'&&css.borderTopWidth==='0px',
            dimmed:getComputedStyle(d,'::backdrop').backgroundColor!=='rgba(0, 0, 0, 0)',
            filled:r.width===innerWidth&&r.height===innerHeight,close:!!c.querySelector('svg')&&c===document.activeElement,
            noCopy:d.innerText.trim()==='',fits:i.width>0&&i.left>=0&&i.right<=innerWidth&&i.top>=x.bottom-1&&i.bottom<=innerHeight,
            aligned:Math.abs(i.left+i.right-innerWidth)<2&&Math.abs(i.top+i.bottom-innerHeight)<2,
            closeWidth:x.width};
        })()`);
        assert.ok(lightbox.transparent&&lightbox.dimmed&&lightbox.filled&&lightbox.close&&lightbox.noCopy&&lightbox.fits&&lightbox.aligned&&lightbox.closeWidth>=48,JSON.stringify(lightbox));
        if(width===1440)await key('Escape',27);
        else if(width===768)await evaluate('document.querySelector(".inspect-media-dialog").click()');
        else await evaluate('document.querySelector(".inspect-media-dialog button").click()');
        await until('!document.querySelector("[data-hero-inspector] .inspect-media-dialog")?.open');
        await exists(inspector);
        await until('document.activeElement?.classList.contains("inspect-thumb")');
        if(width===1440){
          await evaluate('document.activeElement?.blur()');
          await key('Escape',27);
        }else if(width===390||width===768){
          await send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:1});
          const drag=async(selector,dx,dy)=>{
            const point=await evaluate('(()=>{const r=document.querySelector('+JSON.stringify(selector)+').getBoundingClientRect();return {x:r.x+r.width*.55,y:r.y+r.height*.45}})()');
            await send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[point]});
            for(const fraction of [.22,.48,.72,1]){
              await send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:point.x+dx*fraction,y:point.y+dy*fraction}]});
              await delay(42);
            }
            await send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
          };
          if(width===390)await drag('.hero-object canvas',5,98);
          else await drag('[data-hero-inspector] header',5,98);
          await send('Emulation.setTouchEmulationEnabled',{enabled:false});
        }else await press('Закрыть изучение кубика');
        await absent(inspector);
        await until('document.querySelector("[data-hero-orbit]")?.dataset.inspect==="group"');
      }
    });
    await journey('Fine Grain is a separate screen-resolution texture',async()=>{
      await reset(1440);
      for(const width of [1440,390]){
        await viewport(width,900);
        for(const route of ['', 'constructor/']){
          await open(route);
          await until('document.querySelector(".grainient-atmosphere")?.dataset.state==="ready"');
          const detail=await evaluate('('+(()=>{
            const canvas=document.querySelector('.grainient-atmosphere'),grain=canvas.nextElementSibling;
            if(!grain?.matches('.grainient-grain'))return {missing:true};
            const style=getComputedStyle(grain),r=grain.getBoundingClientRect(),c=canvas.getBoundingClientRect();
            const gl=canvas.getContext('webgl2'),p=gl.getParameter(gl.CURRENT_PROGRAM),loc=gl.getUniformLocation(p,'uGrainAmount');
            return {hidden:grain.getAttribute('aria-hidden'),pointer:style.pointerEvents,opacity:style.opacity,repeat:style.backgroundRepeat,
              size:style.backgroundSize,image:style.backgroundImage,animation:style.animationName,
              shaderGrain:loc?gl.getUniform(p,loc):0,cover:Math.abs(r.width-c.width)<1&&Math.abs(r.height-c.height)<1};
          }).toString()+')()');
          assert.ok(!detail.missing,JSON.stringify(detail));
          assert.ok(detail.hidden==='true'&&detail.pointer==='none'&&detail.opacity==='1'&&detail.repeat==='repeat'&&detail.size==='256px 256px'&&detail.image!=='none'&&detail.animation==='none'&&detail.shaderGrain<=.0081&&detail.cover,JSON.stringify(detail));
          const loaded=await evaluate('(()=>{const img=new Image();img.src=getComputedStyle(document.querySelector(".grainient-grain")).backgroundImage.slice(5,-2);return img.decode().then(()=>img.naturalWidth===256&&img.naturalHeight===256)})()');
          assert.ok(loaded);
        }
      }
    });
    await journey('Grainient uses theme colors and stays within the render budget', async()=>{
      const removeClock = await fakeHeroClock();
      await reset(1440);
      await removeClock();
      const ready = () => until('document.querySelector(".grainient-atmosphere")?.dataset.state==="ready"');
      const inspect = () => evaluate('('+(()=>{
        const canvas=document.querySelector('.grainient-atmosphere'),host=canvas.parentElement;
        const gl=canvas.getContext('webgl2'),program=gl.getParameter(gl.CURRENT_PROGRAM);
        const uniform=name=>gl.getUniform(program,gl.getUniformLocation(program,name));
        const hex=getComputedStyle(host).getPropertyValue('--atmosphere-pigment').trim().slice(1);
        const expected=[0,2,4].map(i=>parseInt(hex.slice(i,i+2),16)/255);
        const actual=Array.from(uniform('uColor1'));
        const shade=Array.from(uniform('uColor3'));
        const axis=actual.map((v,i)=>v-shade[i]);
        const norm=axis.reduce((sum,v)=>sum+v*v,0);
        // Read a fresh shader frame, independent of the composited dice and text.
        gl.drawArrays(gl.TRIANGLES,0,3);
        const pixels=new Uint8Array(canvas.width*canvas.height*4);
        gl.readPixels(0,0,canvas.width,canvas.height,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
        let dark=0,accent=0,count=0,signature=0;
        for(let y=4;y<canvas.height;y+=8)for(let x=4;x<canvas.width;x+=8){
          const offset=(y*canvas.width+x)*4;
          const weight=axis.reduce((sum,v,i)=>sum+v*(pixels[offset+i]/255-shade[i]),0)/Math.max(norm,.00001);
          dark+=Number(weight<.30);accent+=Number(weight>.55);count++;
          signature+=weight*(1+x+y*canvas.width);
        }
        const r=canvas.getBoundingClientRect(),p=host.getBoundingClientRect();
        return {width:canvas.width,height:canvas.height,theme:host.dataset.setColor,
          palette:actual,themeMatches:expected.every((v,i)=>Math.abs(v-actual[i])<.001),
          covers:Math.abs(r.width-p.width)<2&&Math.abs(r.height-p.height)<2,
          time:uniform('iTime'),opacity:getComputedStyle(canvas).opacity,
          darkShare:dark/count,accentShare:accent/count,signature};
      }).toString()+')()');
      const check=async()=>{await ready();let a=await inspect();for(let attempt=0;!a.themeMatches&&attempt<16;attempt++){await delay(60);a=await inspect()}assert.ok(a.themeMatches&&a.covers&&a.width*a.height<=360000&&a.opacity==='1'&&a.darkShare>=.60&&a.accentShare>=.03&&a.accentShare<=.35,JSON.stringify(a));return a;};
      await check();
      await evaluate('window.originalAtmosphere=document.querySelector(".grainient-atmosphere"); true');
      for(const color of ['blue','green','yellow','black','red']){
        await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'no-preference'}]});
        await stepHero(color);
        await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
        await check();
        assert.equal(await evaluate('window.originalAtmosphere===document.querySelector(".grainient-atmosphere")'),true);
      }
      for(const width of [1440,390]){
        await viewport(width,900);await delay(200);const a=await check();
        console.log('hero',width,JSON.stringify(a));
      }
      await viewport(1440);
      await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'no-preference'}]});
      await until('document.querySelector(".hero-object [data-hero-orbit]")?.dataset.state==="ready"');
      await delay(400);const before=await inspect();await delay(800);const after=await inspect();
      assert.ok(after.time>before.time&&Math.abs(after.signature-before.signature)>100);
      assert.ok(after.darkShare>=.60&&after.accentShare<=.35);
      await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
      await delay(100);const frozen=(await inspect()).time;await delay(300);assert.equal((await inspect()).time,frozen);
      await open('constructor/');
      await until('document.querySelector("[data-dice-set-constructor]")?.dataset.ready==="true"');
      for(const width of [1440,390]){
        await viewport(width,900);await delay(250);console.log('constructor',width,JSON.stringify(await check()));
      }
      await evaluate('document.documentElement.dataset.setColor="blue"; true');
      await delay(150);await check();
      await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'no-preference'}]});
      await until('["cast","partial"].includes(document.querySelector(".constructor-scene")?.dataset.graphics)');
      await delay(500);const orbitBefore=await inspect();await delay(900);const orbitAfter=await inspect();
      assert.ok(Math.abs(orbitAfter.time-orbitBefore.time)>.05&&Math.abs(orbitAfter.signature-orbitBefore.signature)>100);
      await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
      await delay(150);const stopped=(await inspect()).time;await delay(300);assert.equal((await inspect()).time,stopped);
    });
    await journey('Bento specimens match the approved design and fit every breakpoint',async()=>{
      await reset(1440);
      await exists('.bento-fonts .bento-font-samples');
      for(const width of [1920,1440,1076,768,600,390,320]){
        await viewport(width);await evaluate('document.fonts.ready.then(()=>true)');
        if (width < 768) {
          assert.ok(await evaluate('(()=>{const a=document.querySelector(".home-sections");const first=[...a.children].find(e=>e.getClientRects().length);return !document.querySelector(".benefits").getClientRects().length && !!first?.querySelector(".product-scroller-compact")})()'), 'Mobile home starts with the photo reel');
          continue;
        }
        const result=await evaluate('('+(()=>{
          const grid=document.querySelector('.home-bento-grid'),r=grid.getBoundingClientRect();
          const groups=['.bento-fillers .bento-filler-samples','.bento-colors .bento-body-samples','.bento-fonts .bento-font-samples','.bento-fonts .bento-ink-samples'];
          const counts=groups.map(s=>document.querySelector(s)?.children.length);
          const named=groups.every(s=>{const el=document.querySelector(s);return el?.getAttribute("role")==="group"&&!!el.getAttribute("aria-label")});
          const fits=[...grid.querySelectorAll('.bento-specimens,h2,h3,p,strong,.bento-shape-choices')].every(e=>{const a=e.getBoundingClientRect(),b=e.closest('.bento-tile').getBoundingClientRect();return a.left>=b.left-.5&&a.right<=b.right+.5&&a.top>=b.top-.5&&a.bottom<=b.bottom+.5});
          const buttons=[...grid.querySelectorAll('.bento-shape-choices button')].map(e=>Math.min(e.offsetWidth,e.offsetHeight));
          const opening=document.querySelector('.bento-die').getBoundingClientRect();
          return {counts,named,fits,buttons,overflow:document.documentElement.scrollWidth>innerWidth||grid.scrollWidth>grid.clientWidth+1,clipped:opening.left<r.left||opening.right>r.right};
        }).toString()+')()');
        assert.deepEqual(result.counts,[2,7,4,4]);
        assert.ok(result.named&&result.fits&&!result.overflow&&!result.clipped&&result.buttons.every(n=>n>=44),JSON.stringify({width,...result}));
      }
    });
    await journey('first visit keeps the hero action clear of the cookie notice and dock', async () => {
      for (const [width, height] of [[1440, 900], [768, 1024], [390, 844], [320, 568]]) {
        await viewport(width, height);
        await send('Storage.clearDataForOrigin', { origin: new URL(base).origin, storageTypes: 'local_storage' });
        await open(''); await exists(notice);
        await until('document.querySelector(".hero-action") !== null');
        if (width < 928) {
          const clear = await evaluate('(' + (() => {
            const menu = document.querySelector('.storefront-shell > .mobile-menu-trigger').getBoundingClientRect();
            const notice = document.querySelector('.cookie-notice');
            return [...notice.querySelectorAll('p, a, button')].every(node => {
              const r = node.getBoundingClientRect();
              return r.right <= menu.left || r.top >= menu.bottom;
            });
          }).toString() + ')()');
          assert.ok(clear, 'menu clears cookie text and actions at ' + width);
        }
        assert.equal(await evaluate('(' + (() => {
          const action = document.querySelector('.hero-action');
          const {x,y,width,height} = action.getBoundingClientRect();
          return [.15, .5, .85].every(offset => action.contains(document.elementFromPoint(x + width / 2, y + height * offset)));
        }).toString() + ')()'), true, 'hero action at ' + width + '×' + height);
      }
    });
    await journey('catalog photos fill the card inset and product photography stays independent of 3D', async () => {
      for (const width of [1440, 390]) {
        await reset(width); await open('catalog/');
        assert.equal(await evaluate('(' + (() => {
          const card = document.querySelector('.product-grid .product');
          const image = card.querySelector('.product-visual img');
          const c = card.getBoundingClientRect(), i = image?.getBoundingClientRect();
          return Boolean(i && i.left - c.left <= 2 && i.top - c.top <= 2 && c.right - i.right <= 2);
        }).toString() + ')()'), true);
        await open('product/?item=red'); await heading('Красный');
        await absent('main [aria-label="Формат просмотра"]');
        await until('document.querySelector(".product-detail-main[data-view=photo] img")?.naturalWidth > 0');
        const delta = await evaluate('(' + (() => {
          const img = document.querySelector('.product-detail-main img');
          const {width,height} = img.getBoundingClientRect();
          return Math.abs(width / height - img.naturalWidth / img.naturalHeight);
        }).toString() + ')()');
        assert.ok(delta < 0.02);
        await evaluate('document.querySelector(".product-detail-gallery button[data-media-id=pouches]").click()');
        await until('(()=>{const img=document.querySelector(".product-detail-main[data-media-id=pouches] img");return img?.naturalWidth>0&&img.src.endsWith("/pouches.jpg")})()');
      }
    });
    await journey('exported 404 offers home and catalog at both viewport sizes', async () => {
      for (const width of [390, 1440]) {
        await viewport(width);
        await open('404.html');
        await heading('Страница не найдена');
        const links = await evaluate('[...document.querySelectorAll(".not-found a")].map(a=>a.pathname)');
        assert.deepEqual(links, [new URL('catalog/', base).pathname, new URL('.', base).pathname]);
        assert.ok(await fits());
      }
    });
    await journey('unknown set links do not substitute a different product', async () => {
      await reset(390); await open('product/?item=missing-audit-set');
      await heading('Набор не найден');
      await absent('main .product-detail');
      await press('Вернуться в каталог');
      await heading('Наборы кубиков');
    });
    await journey('legal pages share navigation and retain direct links', async () => {
      await reset(390); await open('terms/');
      for (const [route, button, title] of [
        ['cookies', 'Cookies', 'Политика использования cookies'],
        ['consent', 'Согласие', 'Согласие на обработку персональных данных'],
        ['terms', 'Условия', 'Пользовательское соглашение'],
      ]) {
        await press(button); await heading(title);
        assert.equal(await evaluate('document.querySelector(".legal-documents [aria-current=page]")?.textContent'), button);
        assert.ok((await evaluate('location.pathname')).endsWith('/' + route + '/'));
      }
    });
    await journey('random set is available on every desktop stage and preserves the current stage',async()=>{
      await reset(1440);
      await open('constructor/');
      const root='document.querySelector("[data-dice-set-constructor]")';
      const button='document.querySelector(".constructor-random")';
      for(let stage=1;stage<=5;stage++){
        const sameStage=root+'?.dataset.step==='+JSON.stringify(String(stage));
        await until(sameStage+' && '+root+'.dataset.ready==="true"');
        assert.equal(await evaluate('!!('+button+' && !'+button+'.disabled && '+button+'.getBoundingClientRect().width)'),
          true,'random action is available on stage '+stage);
        const before=await evaluate(root+'.dataset.color');
        await press(constructorCopy.randomSet);
        await until(root+'.dataset.color!=='+JSON.stringify(before));
        assert.equal(await evaluate(sameStage),true,'randomizing must not navigate away from stage '+stage);
        if(stage<5)await press(constructorCopy.next);
      }
    });
    await journey('surfaces use neutral elevation and keep only functional edges',async()=>{
      await fresh(1440);
      const surfaces=async selectors=>evaluate('('+((selectors)=>{
        const palette=document.createElement('span');
        document.body.append(palette);
        const resolve=token=>{palette.style.backgroundColor='var('+token+')';return getComputedStyle(palette).backgroundColor};
        const result=selectors.map(([selector,token,overlay=false,field=false])=>{
          const el=document.querySelector(selector);if(!el)return {selector,missing:true};
          const c=getComputedStyle(el);
          return {selector,fill:c.backgroundColor===resolve(token),radius:selector==='.delivery-map'?parseFloat(c.borderTopLeftRadius)>0:c.borderRadius==='0px',
            border:[c.borderTopWidth,c.borderRightWidth,c.borderBottomWidth,c.borderLeftWidth].every((v,i)=>v===(field&&i===2?'1px':'0px')),
            shadow:overlay?c.boxShadow!=='none':c.boxShadow==='none',
            blur:c.backdropFilter==='none',image:c.backgroundImage==='none'};
        });
        palette.remove();return result;
      }).toString()+')('+JSON.stringify(selectors)+')');
      const check=async selectors=>{for(const r of await surfaces(selectors)){assert.ok(!r.missing&&r.fill&&r.radius&&r.border&&r.shadow&&r.blur&&r.image,JSON.stringify(r))}};

      await check([['.topbar-surface','--clr-surface-flat'],['.delivery-map','--clr-surface-raised']]);
      await exists('footer a[href="https://t.me/abraxdice"]');
      await exists('#faq ' + orderContact);
      await dismissNotice();await absent(notice);
      await open('contacts/');
      await exists('main ' + orderContact);
      await absent('#contact-form');
      await open('delivery/');
      await exists('main ' + orderContact);
      await exists('.delivery-map img[src$="/media/pickup-map.svg"]');
      await viewport(390,844);
      await open('constructor/');
      await until('document.querySelector("[data-dice-set-constructor]")?.dataset.ready==="true"');
      await check([['.question','--clr-surface-flat'],['.topbar-surface','--clr-surface-flat']]);
      await evaluate('document.querySelector(".site-constructor > .mobile-menu-trigger").click()');
      await until('document.querySelector(".home-drawer")?.matches(":modal")');
      const drawerFill=await evaluate('(()=>{const panel=document.querySelector(".home-drawer-panel"), sample=document.createElement("span");sample.style.backgroundColor="var(--clr-surface-recessed)";panel.append(sample);const result=getComputedStyle(panel).backgroundColor===getComputedStyle(sample).backgroundColor;sample.remove();return result})()');
      assert.equal(drawerFill,true);
      await evaluate('document.querySelector(".home-drawer .mobile-menu-trigger").click()');
      await until('!document.querySelector(".topbar-menu").open');
    });
    await journey('delivery map shows a rounded static image and links to Yandex Maps', async()=>{
      for(const width of [1440,768,390,320]){
        await reset(width);await open('delivery/');
        await evaluate('document.querySelector(".delivery-map").scrollIntoView({block:"center",behavior:"instant"})');
        await until('document.querySelector(".delivery-map img")?.naturalWidth>0');
        await absent('.delivery-map iframe, .delivery-map-activate');
        const map=await evaluate(`(()=>{
          const panel=document.querySelector('.delivery-map'),link=panel.querySelector('a');
          return {url:link.href,label:link.textContent,radius:parseFloat(getComputedStyle(panel).borderTopLeftRadius),
            fits:panel.getBoundingClientRect().right<=innerWidth};
        })()`);
        assert.equal(map.label,'Открыть в Яндекс Картах');
        assert.match(map.url,/^https:\/\/yandex\.ru\/maps\/.*pt=37\.514546%2C55\.706812/);
        assert.ok(map.radius>0&&map.fits,JSON.stringify(map));
      }
    });
    await journey('constructor uses native DOM and leaves its scene on navigation', async()=>{
      for(const [width,height] of [[1440,900],[390,844]]){
        await reset(width);await viewport(width,height);await open('constructor/');
        await until('document.querySelector("[data-dice-set-constructor]")?.dataset.ready==="true"');
        assert.equal(await evaluate('document.querySelectorAll("iframe[data-constructor-scene]").length'),0);
        assert.equal(await evaluate('typeof window.preview'), 'undefined');
        await until('document.querySelector(".constructor-scene .scene canvas") || document.querySelector(".constructor-scene .die[data-load-state=fallback]")');
        for(let stage=0;stage<5;stage++){
          await evaluate('(()=>{const root=document.querySelector(".constructor-scroll"),stop=root.querySelectorAll(".scroll-stop")['+stage+'];root.scrollTo({top:stop.getBoundingClientRect().top-root.getBoundingClientRect().top+root.scrollTop,behavior:"instant"})})()');
          await until('document.querySelector("[data-dice-set-constructor]").dataset.step==='+JSON.stringify(String(stage+1)));
          assert.equal(await evaluate('scrollY'),0);
        }
        await evaluate(width===1440 ? 'document.querySelector(".topbar .topbar-cart").click()' :
          'document.querySelector(".site-constructor > .mobile-dock a[href*=cart]").click()');
        await until('location.pathname.endsWith("/cart/")&&!document.querySelector(".constructor-scene")');
      }
    });
    await journey('constructor uses the shared docked notice without covering its purchase actions', async()=>{
      for(const [width,height] of [[1440,900],[928,544],[390,844],[320,360]]){
        await fresh(width);
        await viewport(width,height);
        await open('constructor/');
        await until('document.querySelector("[data-dice-set-constructor]")?.dataset.ready==="true"');
        await exists('.cookie-notice');
        const snap=()=>evaluate('('+(()=>{
          const panel=document.querySelector('.constructor-purchase').getBoundingClientRect();
          const scene=document.querySelector('.constructor-scene').getBoundingClientRect();
          const notice=document.querySelector('.cookie-notice');
          return {stage:document.querySelector('[data-dice-set-constructor]').dataset.step,
            sceneHeight:scene.height, panelBottom:panel.bottom, sceneTop:scene.top, y:scrollY,
            noticeTop:notice?.getBoundingClientRect().top??null,
            noticeBottom:notice?.getBoundingClientRect().bottom??null,
            floating:!!document.querySelector('.cookie-banner')};
        }).toString()+')()');
        const before=await snap();
        assert.ok(!before.floating && before.noticeBottom<=height+1 && before.y===0,JSON.stringify(before));
        assert.ok(width<=576 ? before.noticeBottom<=before.sceneTop : before.noticeTop>=before.panelBottom,JSON.stringify(before));
        if (width>=928 && height>=544) assert.ok(Math.abs(before.noticeBottom-height)<1,'desktop cookie notice is flush with the lower edge');
        assert.ok(await fits());
        await dismissNotice();await absent(notice);
        const after=await snap();
        assert.equal(after.stage,before.stage);
        assert.ok(after.sceneHeight>before.sceneHeight+40 && after.y===0);
        await open('');await absent(notice);
      }
    });
    await journey('compact constructor keeps scene and purchase bar fixed across all five stages', async()=>{
      for(const [width,height] of [[320,360],[320,410],[390,520],[390,844]]){
        await reset(width);await viewport(width,height);await open('constructor/');
        await until('document.querySelector("[data-dice-set-constructor]")?.dataset.ready==="true"');
        const snapshot=()=>evaluate('[".question",".scene-viewport",".picker-viewport",".constructor-purchase"].map(selector=>{const el=document.querySelector(selector),r=el.getBoundingClientRect();return [r.x,r.y,r.width,r.height]})');
        const stable=async()=>{await delay(200);return snapshot()};
        const verifyStages=async()=>{
          await evaluate('document.fonts.ready.then(()=>true)');
          const baseline=await stable();
          assert.equal(await evaluate('getComputedStyle(document.querySelector(".constructor-purchase .button-fill")).fontSize'),'14px','component typography overrides the base button reset');
          for(let stage=1;stage<5;stage++){
            await evaluate('(()=>{const root=document.querySelector(".constructor-scroll"),stop=root.querySelectorAll(".scroll-stop")['+stage+'];root.scrollTo({top:stop.getBoundingClientRect().top-root.getBoundingClientRect().top+root.scrollTop,behavior:"instant"})})()');
            await until('document.querySelector("[data-dice-set-constructor]").dataset.step==='+JSON.stringify(String(stage+1)));
            assert.deepEqual(await stable(),baseline,width+'x'+height+' stage '+(stage+1));
            assert.equal(await evaluate('document.querySelector(".constructor-stage-summary > p").textContent'),stages[stage].question);
            assert.ok(await evaluate('[...document.querySelectorAll(".color-token .picker-face,.filler-option .picker-face")].every(e=>getComputedStyle(e).filter==="none")'),'picker surfaces remain sharp');
            const pager=await evaluate('(()=>{const p=document.querySelector(".constructor-step-progress"), track=p.getBoundingClientRect(),area=document.querySelector(".constructor-experience").getBoundingClientRect();return [p.children.length,[...p.children].findIndex(x=>x.dataset.current==="true"),getComputedStyle(p).flexDirection==="column"&&track.left-area.left===8&&Math.abs((track.top+track.bottom-area.top-area.bottom)/2)<1]})()');
            assert.deepEqual(pager,[stages.length,stage,true]);

            assert.ok(await fits());
            assert.ok(await evaluate('(()=>{const b=document.querySelector(".constructor-purchase .button-fill"),r=b.getBoundingClientRect(),range=document.createRange();range.selectNodeContents(b);const text=range.getBoundingClientRect();return r.height>=44&&text.left>=r.left&&text.right<=r.right&&text.top>=r.top&&text.bottom<=r.bottom&&Math.abs((text.left+text.right-r.left-r.right)/2)<1&&Math.abs((text.top+text.bottom-r.top-r.bottom)/2)<2})()'),'purchase action remains readable and inside its target');
            if(stage===1){
              await until('!document.querySelector(".shape-pagination").hidden');
              const indicator=await evaluate('(()=>{const e=document.querySelector(".shape-pagination"),r=e.getBoundingClientRect(),v=document.querySelector(".scene-viewport").getBoundingClientRect();return {inside:r.left>=v.left&&r.right<=v.right&&r.bottom<=v.bottom+.5&&r.top>v.top+v.height*.5,target:[...e.querySelectorAll("button")].every(b=>b.getBoundingClientRect().height>=44),sceneHeight:v.height}})()');
              assert.ok(indicator.inside&&indicator.target,JSON.stringify({width,height,...indicator}));
            }
          }
        };
        await verifyStages();
        if(width===320&&height===360){
          await press('В корзину');await atCart();
          const editUrl=await until(`document.querySelector('a[href*="edit="]')?.href`);
          await open(editUrl);
          await until('document.querySelector("[data-dice-set-constructor]")?.dataset.ready==="true"&&document.querySelector("[data-dice-set-constructor]").dataset.step==="1"');
          await verifyStages();
          assert.equal(await evaluate('document.querySelector(".constructor-purchase .button-fill").textContent'),'Сохранить изменения');
        }
      }
    });
    await journey('hero rotates only five colors, reloads red and leaves constructor storage alone', async()=> {
      await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
      const removeClock = await fakeHeroClock();
      try {
        await reset(1440);
        await evaluate('localStorage.setItem("abraxdice:set-accent:v1","purple:gold"); true');
        await open(''); await absent(notice);
        assert.equal(await heroColor(),'red');
        assert.equal(await evaluate('document.querySelectorAll(".hero-pagination,.hero-play").length'),0);
        assert.equal(await evaluate('document.querySelector(".hero-color-controls").getClientRects().length'),0);
        await until('typeof window.tickHeroPalette === "function"');
        await evaluate('window.tickHeroPalette(); true');
        assert.equal(await heroColor(),'red');
        await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'no-preference'}]});
        await send('Input.dispatchMouseEvent',{type:'mouseMoved',x:10,y:10});
        await until('document.querySelector(".hero-object [data-hero-orbit]")?.dataset.state==="ready"');
        await evaluate('window.beforeHeroCanvas=document.querySelector(".hero-object canvas"); true');
        for(const color of ['blue','green','yellow','black','red','blue']) await stepHero(color);
        assert.equal(await evaluate('window.beforeHeroCanvas===document.querySelector(".hero-object canvas")'),true);
        assert.equal(await evaluate('localStorage.getItem("abraxdice:set-accent:v1")'),'purple:gold');
        await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
        await open(''); await absent(notice);
        assert.equal(await heroColor(),'red');
        assert.equal(await evaluate('localStorage.getItem("abraxdice:set-accent:v1")'),'purple:gold');
      } finally {
        await removeClock();
        await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
      }
    });
    await journey('desktop sidebar expands the same Home canvas and keeps accessible navigation', async()=>{
      await reset(1440);
      await viewport(1440,900);
      const geometry=()=>evaluate('(()=>{const h=document.querySelector(".hero"); const s=document.querySelector(".home-sidebar"); const p=h.querySelector(".hero-action"); const b=h.getBoundingClientRect(), d=p.getBoundingClientRect();return {width:b.width,right:b.right,side:s.getBoundingClientRect().width,inside:d.top>=b.top&&d.bottom<=b.bottom,items:s.querySelectorAll(".home-sidebar-links a").length};})()');
      const expanded=await geometry();
      assert.equal(expanded.items,5);
      assert.equal(expanded.inside,true);
      assert.ok(Math.abs(expanded.right-1440)<1);
      await press('Свернуть меню');
      await until('document.querySelector(".storefront-shell").hasAttribute("data-sidebar-collapsed")');
      const collapsed=await geometry();
      assert.equal(collapsed.side,72);
      assert.equal(collapsed.width-expanded.width,180);
      assert.equal(collapsed.right,expanded.right);
      assert.equal(collapsed.inside,true);
      await press('Развернуть меню');
      await until('!document.querySelector(".storefront-shell").hasAttribute("data-sidebar-collapsed")');
      await press('Случайный набор');
      await until('location.pathname.endsWith("/constructor/") && location.search==="?random=1"');
      await until('document.querySelector("[data-dice-set-constructor]")?.dataset.ready==="true"');
      const constructorWidth=()=>evaluate('document.querySelector(".constructor-scene").getBoundingClientRect().width');
      const sceneWidth=await constructorWidth();
      assert.ok(await evaluate('document.querySelector(".home-sidebar a[aria-current=page]").pathname.endsWith("/constructor/")'));
      await press('Свернуть меню');
      await until('document.querySelector(".site-constructor").hasAttribute("data-sidebar-collapsed")');
      assert.equal(Math.round((await constructorWidth())-sceneWidth),180);
    });
    await journey('mobile drawer keeps the emblem in place, locks the background, and restores focus',async()=>{
      for(const [width,height] of [[390,844],[320,568]]){
        await reset(width);await viewport(width,height);
        const emblem=(where)=>evaluate('(()=>{const b=document.querySelector('+JSON.stringify(where+' .mobile-menu-trigger')+').getBoundingClientRect(); return [b.x,b.y,b.width,b.height]})()');
        const closed=await emblem('.storefront-shell >');
        await evaluate('document.querySelector(".storefront-shell > .mobile-menu-trigger").click()');
        await until('document.querySelector(".home-drawer")?.matches(":modal")');
        assert.deepEqual(await emblem('.home-drawer'),closed);
        assert.equal(await evaluate('document.querySelectorAll(".home-drawer-links a").length'),5);
        assert.equal(await evaluate('getComputedStyle(document.querySelector(".storefront-scroll")).overflowY'),'hidden');
        assert.equal(await evaluate('document.querySelector(".home-drawer").contains(document.activeElement)'),true);
        for(const type of ['keyDown','keyUp'])await send('Input.dispatchKeyEvent',{type,key:'Escape',code:'Escape',windowsVirtualKeyCode:27});
        await until('!document.querySelector(".home-drawer").open && document.activeElement.matches(".mobile-menu-trigger")');
        assert.ok(await fits());
        await evaluate('document.querySelector(".storefront-shell > .mobile-menu-trigger").click()');
        await until('document.querySelector(".home-drawer")?.matches(":modal")');
        await evaluate('Array.from(document.querySelectorAll(".home-drawer-links a")).find(a=>a.pathname.endsWith("/catalog/")).click()');
        await until('location.pathname.endsWith("/catalog/")');
      }
      await open('constructor/');
      await until('document.querySelector("[data-dice-set-constructor]")?.dataset.ready==="true"');
      const trigger='.site-constructor > .mobile-menu-trigger';
      const box=selector=>evaluate('(()=>{const b=document.querySelector('+JSON.stringify(selector)+').getBoundingClientRect();return [b.x,b.y,b.width,b.height]})()');
      const closed=await box(trigger);
      await evaluate('document.querySelector('+JSON.stringify(trigger)+').click()');
      await until('document.querySelector(".home-drawer")?.matches(":modal")');
      assert.deepEqual(await box('.home-drawer .mobile-menu-trigger'),closed);
      assert.equal(await evaluate('document.querySelectorAll(".home-drawer-links a").length'),5);
      assert.ok(await evaluate('document.querySelector(".home-drawer-links a[aria-current=page]").pathname.endsWith("/constructor/")'));
      await evaluate('document.querySelector(".home-drawer .mobile-menu-trigger").click()');
      await until('!document.querySelector(".home-drawer").open && document.activeElement.matches(".mobile-menu-trigger")');
    });
    await journey('home gradient and button follow the live hero palette on desktop and compact layouts',async()=>{
      const removeClock = await fakeHeroClock();
      try {
      for (const [width,height] of [[1440,830],[768,1024],[390,792]]) {
        await send('Page.navigate',{url:'about:blank'});
        await until('location.href==="about:blank"');
        await reset(width); await viewport(width,height);
        await send('Input.dispatchMouseEvent',{type:'mouseMoved',x:0,y:0});
        const pigment='getComputedStyle(document.querySelector(".hero-split")).getPropertyValue("--atmosphere-pigment").trim()';
        const buttonFill='getComputedStyle(document.querySelector(".hero-action")).backgroundColor';
        const checkFill=async hex=>{
          const value=Number.parseInt(hex.slice(1),16);
          const rgb = 'rgb(' + [value >> 16, (value >> 8) & 255, value & 255].join(', ') + ')';
          await until(buttonFill + '===' + JSON.stringify(rgb));
          const gradient = await evaluate('getComputedStyle(document.querySelector(".hero-split")).backgroundImage');
          const wide = width === 1440;
          const shade = wide ? 'rgb(8, 5, 5)' : 'rgb(8, 9, 9)';
          const selector = 'getComputedStyle(document.querySelector(".hero-split"))';
          assert.equal(await evaluate(selector + '.getPropertyValue("--hero-gradient-direction").trim()'), wide ? 'to right' : 'to bottom');
          assert.ok(gradient.startsWith('linear-gradient') && (!wide || gradient.includes('to right')), gradient);
          assert.ok(gradient.indexOf(shade) >= 0 && gradient.lastIndexOf(rgb) > gradient.indexOf(shade), gradient);
          if (!wide) {
            assert.ok(gradient.includes(shade + ' 14%'), gradient);
            assert.ok(gradient.includes('52%'), gradient);
          }
        };
        await until('('+pigment+')==="#50090a"');
        await checkFill('#50090a');
        await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'no-preference'}]});
        for (const [color,expected] of [['blue','#0a2450'],['green','#0a3522']]) {
          await stepHero(color);
          await until('('+pigment+')==='+JSON.stringify(expected));
          await checkFill(expected);
        }
        await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
      }
      } finally {
        await removeClock();
        await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
      }
    });
    await journey('home uses one adaptive canvas, title and CTA without horizontal overflow', async()=>{
      await open('');
      await until('document.querySelector(".hero-wordmark")?.naturalWidth > 0 && document.fonts.status === "loaded"');
      for(const [width,height] of [[320,568],[390,844],[576,700],[768,1024],[928,543],[928,544],[1440,900],[2560,1440]]){
        await viewport(width,height);
        await until('innerWidth === '+width+' && innerHeight === '+height);
        const g=await evaluate('('+(()=>{
          const get=s=>document.querySelector(s), box=s=>get(s).getBoundingClientRect();
          const hero=box('.hero'), stage=box('.hero-object'), title=box('.hero-copy'), action=box('.hero-action');
          return {right:hero.right, inside:action.top>=hero.top&&action.bottom<=hero.bottom, clips:getComputedStyle(get('.hero')).overflowX==='clip',
            scene:stage.width===hero.width&&stage.height===hero.height, titleFits:title.x>=hero.x&&title.right<=hero.right,
            actionFits:action.top>=title.bottom&&action.right<=hero.right, noOverflow:document.documentElement.scrollWidth<=innerWidth,
            thumbs:getComputedStyle(get('.hero-color-controls')).display!=='none',
            pagination:!!get('.hero-pagination'), play:!!get('.hero-play')};
        }).toString()+')()');
        const wide=width>=928&&height>=544;
        assert.ok(g.inside&&g.clips&&g.scene&&g.titleFits&&g.actionFits&&g.noOverflow,JSON.stringify({width,height,g}));
        assert.equal(g.thumbs,false);
        assert.equal(g.pagination,false);
        assert.equal(g.play,false);
        if(wide)assert.ok(Math.abs(g.right-width)<1);
      }
    });
    await journey('storefront scrolls between a fixed navigation row and a dismissible notice row', async()=>{
      for(const [width,height] of [[1440,900],[768,1024],[390,844]]){
        await fresh(width);
        await viewport(width,height);
        const snapshot=()=>evaluate('('+(()=>{
          const scroll=document.querySelector('.storefront-scroll'), hero=scroll.querySelector('.hero'), notice=document.querySelector('.cookie-notice');
          const header=document.querySelector(innerWidth>=928 && innerHeight>=544 ? '.topbar' : '.storefront-shell > .mobile-dock');
          const r=e=>e.getBoundingClientRect();
          return {y:scroll.scrollTop, pageY:scrollY, nav:r(header).y,
            viewport:r(scroll).height, gutter:r(hero).left, right:r(hero).right,
            notice:notice?[r(notice).x,r(notice).y,r(notice).right,r(notice).bottom]:null, start:r(scroll).top, end:r(scroll).bottom,
            background:getComputedStyle(scroll.closest('.storefront-shell')).backgroundColor,
            radius:getComputedStyle(hero).borderRadius
          };
        }).toString()+')()');
        const origin=await snapshot();
        assert.ok(origin.notice && Math.abs(origin.notice[0]-origin.gutter)<1&&Math.abs(origin.notice[2]-origin.right)<1,JSON.stringify(origin));
        assert.ok((width>=928 ? origin.notice[1]>=origin.end && Math.abs(origin.notice[3]-height)<1 : origin.notice[3]<=origin.start) && origin.pageY===0 && origin.radius!=='0px');
        assert.equal(origin.background,'rgb(8, 9, 9)');
        await evaluate('document.querySelector(".storefront-scroll").scrollTo({top:900,behavior:"instant"})');
        await until('document.querySelector(".storefront-scroll").scrollTop > 100');
        const scrolled=await snapshot();
        assert.deepEqual(scrolled.notice,origin.notice);
        assert.equal(scrolled.nav,origin.nav);
        assert.equal(scrolled.pageY,0);
        await dismissNotice();await absent(notice);
        const dismissed=await snapshot();
        assert.ok(dismissed.viewport>origin.viewport+40);
        assert.ok(dismissed.y>100 && dismissed.pageY===0);
        if(width===1440){
          await press('О нас');
          await until('location.hash==="#about"');
          await until('(()=>{const a=document.querySelector("#about")?.getBoundingClientRect(),s=document.querySelector(".storefront-scroll")?.getBoundingClientRect();return !!a&&!!s&&a.bottom>s.top&&a.top<s.bottom})()');
          await press('Наборы');
          await until('location.pathname.endsWith("/catalog/")');
          await evaluate('history.back()');
          await until('location.hash==="#about" && !!document.querySelector(".storefront-scroll")');
          await until('(()=>{const a=document.querySelector("#about")?.getBoundingClientRect(),s=document.querySelector(".storefront-scroll")?.getBoundingClientRect();return !!a&&!!s&&a.bottom>s.top&&a.top<s.bottom})()');
        }
        await open('');await absent(notice);
      }
    });
    await journey('home showcases seven photographed sets and catalog cards keep themed white controls',async()=>{
      await reset(1440);
      await until('document.querySelectorAll(".product-scroller-compact .product-compact").length===7');
      assert.equal(await evaluate('document.querySelectorAll(".product-scroller-compact .product-visual > img:not(.product-hover-photo)").length'),7);
      await evaluate('(()=>{const r=document.querySelector(".product-scroller-compact");r.scrollIntoView({block:"center",behavior:"instant"});r.querySelectorAll("img").forEach(i=>i.loading="eager")})()');
      await until('[...document.querySelectorAll(".product-scroller-compact .product-hover-photo")].length===7 && [...document.querySelectorAll(".product-scroller-compact .product-hover-photo")].every(x=>x.complete&&x.naturalWidth>0&&x.dataset.loaded==="true")');
      const registered = await evaluate('(' + (() => {
        return [...document.querySelectorAll('.product-scroller-compact .product-hover-photo')].every(hover => {
          const base = hover.parentElement.querySelector('img:not(.product-hover-photo)');
          const a = base.getBoundingClientRect(), b = hover.getBoundingClientRect();
          return base.getAttribute('src').includes('/hover/aligned/') && !hover.getAttribute('src').includes('/hover/') &&
            base.naturalWidth === hover.naturalWidth && base.naturalHeight === hover.naturalHeight &&
            Math.abs(a.x-b.x)<.5 && Math.abs(a.y-b.y)<.5 &&
            Math.abs(a.width-b.width)<.5 && Math.abs(a.height-b.height)<.5 &&
            getComputedStyle(base).objectFit === getComputedStyle(hover).objectFit &&
            getComputedStyle(base).objectPosition === getComputedStyle(hover).objectPosition;
        });
      }).toString() + ')()');
      assert.ok(registered, 'White cover and color hover must share the exact photo canvas and crop');
      assert.ok(await evaluate('(()=>{const r=document.querySelector(".product-scroller-compact");return r.clientWidth<r.scrollWidth&&r.dataset.looping==="false"&&getComputedStyle(r).scrollbarWidth==="none"})()'));
      assert.ok(await evaluate('!document.querySelector(".product-scroller .product-add,.product-scroller .product-price")'));
      for (const width of [1440, 1076, 768, 390, 320]) {
        await viewport(width);
        await evaluate('document.fonts.ready.then(()=>true)');
        const cards = await evaluate('(' + (() => {
          return [...document.querySelectorAll('.product-scroller-compact .product-compact')].map(card => {
            const photo = card.querySelector('.product-visual');
            const img = photo.querySelector('img');
            const c = card.getBoundingClientRect(), p = photo.getBoundingClientRect(), i = img.getBoundingClientRect();
            return { transparent: [card,photo].every(e=>{const style=getComputedStyle(e); return style.backgroundImage==='none'&&style.backgroundColor==='rgba(0, 0, 0, 0)'}), noTitle: !card.querySelector('h3'), namedLink: !!card.querySelector('.product-open').getAttribute('aria-label'), width: c.width, square: getComputedStyle(card).borderTopLeftRadius==='0px',top: p.top-c.top,
              left: p.left-c.left, right: c.right-p.right, ratio: p.width/p.height,
              filled: Math.abs(i.width-p.width)<1 && Math.abs(i.height-p.height)<1 &&
                Math.abs(i.top-p.top)<1 && Math.abs(i.left-p.left)<1 &&
                getComputedStyle(img).objectFit==='cover' };
          });
        }).toString() + ')()');
        assert.equal(cards.length,7);
        for (const card of cards) {
          assert.ok(Math.abs(card.top)<=1 && Math.abs(card.left)<=1 && Math.abs(card.right)<=1 &&
            Math.abs(card.ratio-196/153)<.02 && card.filled && card.transparent && card.noTitle && card.namedLink && card.square && card.width>=Math.min(340,width*.7), JSON.stringify({width,...card}));
        }
      }
      await evaluate('(()=>{const r=document.querySelector(".product-scroller-compact");r.scrollLeft=r.clientWidth})()');
      await until('document.querySelector(".product-scroller-compact")?.dataset.canScrollStart==="true"');
      await reset(1440);
      for(const path of ['catalog/']){
        await open(path);
        assert.equal(await evaluate('document.querySelectorAll(".product h3,.product .product-attributes").length'),0);
        const colors=await evaluate('('+(()=>{
          return Object.fromEntries(['red','blue','green'].map(id=>{
            const card=document.querySelector('.product[data-set-color='+id+']');
            if(!card)return [id,null];
            const base=getComputedStyle(card), b=getComputedStyle(card.querySelector('.product-add'));
            return [id,{pigment:base.getPropertyValue('--atmosphere-pigment').trim(),gradient:base.backgroundImage,
              color:b.color,border:b.borderTopColor,text:base.color}];
          }));
        }).toString()+')()');
        for(const [id,pigment] of [['red','#50090a'],['blue','#0a2450'],['green','#0a3522']]){
          const card=colors[id];
          assert.equal(card?.pigment,pigment);
          assert.match(card.gradient,/linear-gradient/);
          assert.equal(card.color,'rgb(255, 255, 255)');
          assert.equal(card.border,'rgb(255, 255, 255)');
          assert.equal(card.text,'rgb(255, 255, 255)');
        }
      }
    });
    await journey('home keeps one hero action and shows selected review photos',async()=>{
      await open('');
      assert.equal(await evaluate('document.body.textContent.includes("@abraxdice")'), false);
      assert.equal(await evaluate('[...document.querySelectorAll(".faq-list details p")].every(p => p.textContent.trim().length > 0)'), true);
      await reset(1440);
      assert.equal(await evaluate('document.querySelectorAll(".hero a").length'),1);
      assert.ok(await evaluate('document.querySelector(".hero-action").pathname.endsWith("/constructor/")'));
      assert.ok(await evaluate('!document.querySelector(".hero-action svg")'));
      assert.ok(await evaluate('document.querySelector(".hero-wordmark").src.endsWith("/abrax-wordmark-white.svg")'));
      assert.equal(await evaluate('document.querySelectorAll(".hero-thumb").length'),5);
      assert.equal(await evaluate('document.querySelector(".hero-color-controls").getClientRects().length'),0);
      assert.equal(await evaluate('document.querySelectorAll(".hero-dot,.hero-play").length'),0);
      await absent('main #contacts');
      await absent('header .nav a[href="/"]');
      await exists('main .benefits .home-bento');
      for (const width of [1920,1440,1076,768,600,390,320]) {
        await viewport(width);
        await evaluate('document.fonts.ready.then(()=>true)');
        if (width < 768) {
          assert.ok(await evaluate('(()=>{const a=document.querySelector(".home-sections");const first=[...a.children].find(e=>e.getClientRects().length);return !document.querySelector(".benefits").getClientRects().length && !!first?.querySelector(".product-scroller-compact")})()'), 'Mobile home starts with the photo reel');
          continue;
        }
        const layout = await evaluate('(' + (() => {
          const grid=document.querySelector('.home-bento-grid'), die=document.querySelector('.bento-die');
          const top=grid.querySelector('.bento-build').getBoundingClientRect();
          const bottom=grid.querySelector('.bento-fillers').getBoundingClientRect();
          const opening=die.getBoundingClientRect();
          const g=grid.getBoundingClientRect();
          const desktop=g.width>=1024;
          const tablet=g.width>=600&&!desktop;
          return { width:g.width, desktop, tablet,
            columns: getComputedStyle(grid).gridTemplateColumns.split(' ').length,
            noOverflow: grid.scrollWidth<=grid.clientWidth+1 && opening.left>=g.left && opening.right<=g.right &&
              g.left>=0 && g.right<=document.documentElement.clientWidth+1,
            tiles: grid.querySelectorAll('.bento-tile').length,
            seam: Math.abs((top.bottom+bottom.top)/2-(opening.top+opening.bottom)/2),
            contained:[...grid.children].every(tile=>{
              const r=tile.getBoundingClientRect();
              return [...tile.querySelectorAll('h2,h3,p,strong')].every(e=>{
                const q=e.getBoundingClientRect();
                return q.left>=r.left-.5&&q.right<=r.right+.5&&q.top>=r.top-.5&&q.bottom<=r.bottom+.5;
              });
            }) };
        }).toString() + ')()');
        assert.ok(layout.contained && layout.noOverflow && layout.tiles===7 &&
          layout.columns===(layout.desktop?4:2) && layout.seam<(layout.desktop?1:20), JSON.stringify({width,...layout}));
      }
      await viewport(1440);
      assert.ok(await evaluate('!!document.querySelector(".about-logo[src$=\\"abrax-lockup-on-dark.svg\\"]")'));
      assert.equal(await evaluate('getComputedStyle(document.querySelector("#about figure img")).objectFit'),'cover');
      await until('document.querySelector("#about figure figcaption")?.textContent?.trim()==="Фото 1 из 3"');
      await evaluate('document.querySelector("#about figure").scrollIntoView({block:"center",behavior:"instant"})');
      for(const [index,path] of ["/launch-2026/pouches.jpg","/launch-2026/dice/amber/d4-01.webp","/launch-2026/blue.jpg"].entries()){
        await until('(()=>{const img=document.querySelector("#about figure img");return img?.complete&&img.naturalWidth>0&&img.getAttribute("src").endsWith('+JSON.stringify(path)+')})()');
        assert.equal(await evaluate('document.querySelector("#about figure figcaption").textContent.trim()'),'Фото '+(index+1)+' из 3');
        if(index<2)await press('Следующее фото');
      }
      await press('Следующее фото');
      await until('document.querySelector("#about figure figcaption").textContent.trim()==="Фото 1 из 3"');
      await press('Предыдущее фото');
      await until('document.querySelector("#about figure figcaption").textContent.trim()==="Фото 3 из 3"');
      assert.equal(await evaluate('document.querySelector("#about figure img").dataset.mediaId'),"about-blue-set");
      await viewport(390,844);
      assert.ok(await fits());
    });
    await journey('inspector content follows the selected die without visible navigation controls',async()=>{
      await reset(1440);
      await open('constructor/');
      const diag='document.querySelector(".constructor-scene")?.constructorDiagnostics';
      await until(diag+'?.dice.every(d=>d.cast)');
      await evaluate('document.querySelector(".scene").focus()');
      const key=async(key,code,vk)=>{for(const type of ['keyDown','keyUp'])await send('Input.dispatchKeyEvent',{type,key,code,windowsVirtualKeyCode:vk,...(type==='keyDown'&&key==='Enter'?{text:'\r'}:{})})};
      await key('Enter','Enter',13);
      await until(diag+'.inspectPhase==="inspect"');
      assert.equal(await evaluate('document.querySelector("[data-inspect-title]").textContent'),'D20');
      assert.ok(await evaluate('document.querySelector("[data-inspect-description]").textContent.length>0'));
      assert.equal(await evaluate('document.querySelectorAll("[data-inspect-meta],[data-inspect-prev],[data-inspect-next]").length'),0);
      const assertMedia=async()=>{
        const config=await evaluate(diag+'.configuration');
        const shape=await evaluate(diag+'.dice['+await evaluate(diag+'.inspectIndex')+'].shape');
        const hasPublishedPhoto=mediaForSet(config,shape).photos.some(({ asset })=>!asset.src.startsWith('/photos/about-review/'));
        if(!hasPublishedPhoto)return;
        await until('document.querySelector(".inspect-thumbs")?.childElementCount>0');
        const rendered=await evaluate('(()=>{const reel=document.querySelector(".inspect-thumbs");return reel.childElementCount<=5&&getComputedStyle(reel).scrollbarWidth==="none"&&[...reel.querySelectorAll("img")].every(i=>!i.src.includes("/photos/about-review/"))})()');
        assert.ok(rendered, 'Short inspector reel uses only public media and no native scrollbar');
      };
      await assertMedia();
      assert.equal(await evaluate('getComputedStyle(document.querySelector(".constructor-purchase")).display'), 'none');
      await absent('.inspect-media summary');
      assert.equal(await evaluate('getComputedStyle(document.querySelector(".inspect-thumbs")).scrollbarWidth'), 'none');

      assert.ok(await evaluate('[...document.querySelectorAll(".inspect-thumb")].every(e=>!e.getAttribute("aria-label").startsWith("Видео Видео"))'));
      await evaluate('document.querySelector(".inspect-thumb").focus()');
      await key('Enter','Enter',13);
      await until('document.querySelector(".inspect-media-dialog").open&&document.querySelector(".inspect-media-stage img")?.naturalWidth>0');
      await key('Escape','Escape',27);
      await until('!document.querySelector(".inspect-media-dialog").open&&'+diag+'.inspectPhase==="inspect"');
      assert.ok(await evaluate('document.activeElement.matches(".inspect-thumb")'));
      const videoThumb = '.inspect-thumb[data-media-id^=video-]';
      if (await evaluate('!!document.querySelector('+JSON.stringify(videoThumb)+')')) {
        await evaluate('document.querySelector('+JSON.stringify(videoThumb)+').focus()');
        await key('Enter','Enter',13);
        await until('document.querySelector(".inspect-media-dialog").open&&document.querySelector(".inspect-media-stage video")?.readyState>=1');
        assert.ok(await evaluate('document.querySelector(".inspect-media-stage video").paused&&!document.querySelector(".inspect-media-stage video").autoplay'));
        await key('Escape','Escape',27);
        await until('!document.querySelector(".inspect-media-dialog").open');
      }
      await evaluate('document.querySelector(".scene").focus()');
      for(let i=0;i<7;i++){
        const previous=await evaluate(diag+'.inspectIndex');
        await key('ArrowRight','ArrowRight',39);
        await until(diag+'.inspectPhase==="inspect"&&'+diag+'.inspectIndex==='+((previous+1)%7));
        const shape=await evaluate(diag+'.dice['+((previous+1)%7)+'].shape');
        await until('document.querySelector("[data-inspect-title]").textContent.startsWith('+JSON.stringify(shape.toUpperCase())+')');
        await assertMedia();
      }
      await key('Escape','Escape',27);
      await until(diag+'.inspectPhase==="group"&&document.querySelector(".inspect-info").hidden');
    });
    await journey('inspector has static media for reduced motion and WebGL failure',async()=>{
      await reset(390);await open('constructor/');
      const diag='document.querySelector(".constructor-scene")?.constructorDiagnostics';
      const key=async(key,code,vk)=>{for(const type of ['keyDown','keyUp'])await send('Input.dispatchKeyEvent',{type,key,code,windowsVirtualKeyCode:vk,...(type==='keyDown'&&key==='Enter'?{text:'\r'}:{})})};
      const openInspector=async()=>{
        await until(diag+'?.dice.length===8');
        await evaluate('document.querySelector(".scene").focus()');
        await key('Enter','Enter',13);
        await until(diag+'.inspectPhase==="inspect"');
        await until('document.querySelector(".inspect-static-media img")?.naturalWidth>0');
      };
      await until(diag+'?.dice.every(d=>d.cast)');
      await openInspector();
      const slot=await evaluate(diag+'.inspectIndex');
      assert.equal(await evaluate('getComputedStyle(document.querySelector(".scene canvas")).visibility'),'hidden');
      assert.ok(await evaluate('(()=>{const a=document.querySelector(".scene").getBoundingClientRect(),b=document.querySelector(".inspect-static-media").getBoundingClientRect();return a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top})()'));
      assert.equal(await evaluate('document.querySelectorAll(".scene canvas").length'),1);
      await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'no-preference'}]});
      await absent('.inspect-static-media');
      assert.equal(await evaluate(diag+'.inspectIndex'),slot);
      await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
      await until('document.querySelector(".inspect-static-media img")?.naturalWidth>0');
      assert.equal(await evaluate(diag+'.inspectIndex'),slot);
      const {identifier}=await send('Page.addScriptToEvaluateOnNewDocument',{source:`const original=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(type,...args){return type==='webgl'||type==='webgl2'||type==='experimental-webgl'?null:original.call(this,type,...args)}`});
      try{
        await open('constructor/');
        await until('document.querySelector(".constructor-scene")?.dataset.graphics==="fallback"');
        await openInspector();
        assert.equal(await evaluate('document.querySelectorAll(".scene canvas").length'),0);
        const first=await evaluate(diag+'.inspectIndex');
        await key('ArrowRight','ArrowRight',39);
        await until(diag+'.inspectIndex==='+((first+1)%7));
        await until('document.querySelector(".inspect-static-media img")?.naturalWidth>0');
        await key('Escape','Escape',27);
        await until(diag+'.inspectPhase==="group"');
        await openInspector();
        await press('В корзину');await atCart();await count(1);
      }finally{await send('Page.removeScriptToEvaluateOnNewDocument',{identifier})}
    });
    await journey('inspector purchases and edits the complete set',async()=>{
      await reset(390);await open('constructor/');
      const diag='document.querySelector(".constructor-scene")?.constructorDiagnostics';
      const enter=async()=>{
        await until(diag+'?.dice.every(d=>d.cast)');
        await evaluate('document.querySelector(".scene").focus()');
        for(const type of ['keyDown','keyUp'])await send('Input.dispatchKeyEvent',{type,key:'Enter',code:'Enter',windowsVirtualKeyCode:13,...(type==='keyDown'?{text:'\r'}:{})});
        await until(diag+'.inspectPhase==="inspect"');
      };
      await enter();
      await evaluate('(()=>{const b=document.querySelector(".inspect-purchase button");b.click();b.click()})()');
      await atCart();await count(1);assert.equal(await total(),1400);
      const originalId=await evaluate('document.querySelector("main article").dataset.cartId');
      await open('constructor/?edit='+encodeURIComponent(originalId));await enter();
      await evaluate('(()=>{document.querySelector(".inspect-settings").open=true;const e=document.querySelector(".inspect-setting select[name=bodyColor]");e.value="green";e.dispatchEvent(new Event("change",{bubbles:true}))})()');
      await until(diag+'.configuration.style.bodyColor==="green"');
      await press('Сохранить изменения');await atCart();await count(1);
      assert.equal(await evaluate('document.querySelector("main article").dataset.cartId'),originalId);
      assert.match(await cartLine(),/Зелёный/);assert.equal(await total(),1400);
    });
    await journey('inspector settings update the same draft without changing stage',async()=>{
      await reset(1440);
      await open('constructor/');
      const diag='document.querySelector(".constructor-scene")?.constructorDiagnostics';
      await until(diag+'?.dice.every(d=>d.cast)');
      await evaluate('document.querySelector(".scene").focus()');
      const key=async(key,code,vk)=>{for(const type of ['keyDown','keyUp'])await send('Input.dispatchKeyEvent',{type,key,code,windowsVirtualKeyCode:vk,...(type==='keyDown'&&key==='Enter'?{text:'\r'}:{})})};
      await key('Enter','Enter',13);
      await until(diag+'.inspectPhase==="inspect"');
      const scroll=await evaluate('document.querySelector(".constructor-scroll").scrollTop');
      await key('ArrowRight','ArrowRight',39);
      await until(diag+'.inspectIndex===6&&'+diag+'.inspectPhase==="inspect"');
      await key('ArrowRight','ArrowRight',39);
      await until(diag+'.inspectIndex===0&&'+diag+'.inspectPhase==="inspect"');
      await press('Настройки набора');
      const choose=async(name,value)=>{
        await evaluate('(()=>{const e=document.querySelector(".inspect-setting select[name="+JSON.stringify('+JSON.stringify(name)+')+"]");e.value='+JSON.stringify(value)+';e.dispatchEvent(new Event("change",{bubbles:true}));return true})()');
        await until('document.querySelector(".inspect-setting select[name="+JSON.stringify('+JSON.stringify(name)+')+"]").value==='+JSON.stringify(value));
      };
      await choose('bodyColor','green');
      await choose('numeralFont','avqest');
      await choose('numeralColor','silver');
      await choose('filler','foil');
      await choose('shape','pyramid');
      await until(diag+'.configuration.forms.d4==="pyramid"&&'+diag+'.scrollState.shape==="pyramid"');
      await until('document.querySelector(".constructor-scene").dataset.loadedFont==="avqest"');
      const config=await evaluate(diag+'.configuration');
      assert.deepEqual(config.style,{material:'resin',bodyColor:'green',numeralFont:'avqest',numeralColor:'silver',filler:'foil'});
      assert.equal(await evaluate(diag+'.inspectIndex'),0);
      assert.equal(await evaluate(diag+'.inspectPhase'),'inspect');
      assert.equal(await evaluate('document.querySelector(".constructor-scroll").scrollTop'),scroll);
      assert.equal(await evaluate('document.querySelector(".constructor-scene").dataset.setInk'),'silver');
      await key('Escape','Escape',27);
      await until(diag+'.inspectPhase==="group"');
      await send('Page.reload');
      await until(diag+'?.configuration?.forms.d4==="pyramid"');
      assert.deepEqual(await evaluate(diag+'.configuration'),config);
    });
    await journey('expanded palette and restored draft compatibility',async()=>{
      await reset(1440);
      await open('constructor/');
      const preview='document.querySelector(".constructor-scene")?.constructorDiagnostics';
      await until(preview+'?.configuration');
      await evaluate('(()=>{const draft='+preview+'.configuration;draft.style.bodyColor="water-blue";sessionStorage.setItem("abraxdice:set-draft:v2:create",JSON.stringify(draft));return true})()');
      await send('Page.reload');
      await until(preview+'?.configuration?.style?.bodyColor==="water-blue"');
      await delay(350);
      assert.equal(await evaluate(preview+'.configuration.style.bodyColor'),'water-blue');
      assert.deepEqual(await evaluate(preview+'.palette.map(c=>c[0]).sort()'),['amber','black','blue','brown','clear','green','purple','red','red-green','red-green-dark','red-white','warm-red','water-blue','water-turquoise','yellow','yellow-green']);
      assert.ok(await evaluate('document.querySelectorAll(".colors [aria-selected=true]").length>0'));
      assert.ok(await evaluate('!document.querySelector(".constructor-purchase").innerText.includes("Этот цвет пока недоступен")'));
      await evaluate('document.querySelectorAll(".desktop-steps button")[4].click()');
      await until('document.querySelector("[data-dice-set-constructor]").dataset.step==="5"');
      await until('!document.querySelector(".constructor-purchase .button-fill").disabled');
      await evaluate('document.querySelectorAll(".desktop-steps button")[0].click()');
      await until('document.querySelector("[data-dice-set-constructor]").dataset.step==="1"');
      await evaluate('document.querySelector(\'.colors [data-copy="1"] [data-color="clear"]\').click()');
      await until(preview+'.configuration.style.bodyColor==="clear"');
      await until('!document.querySelector(".constructor-purchase .button-fill").disabled');
      assert.equal(await evaluate('JSON.parse(sessionStorage.getItem("abraxdice:set-draft:v2:create")).style.bodyColor'),'clear');
      await until(preview+'?.dice?.every(d=>d.cast?.bodyOpacity===0)');
      for(const color of ['black','red-white','red-green','yellow-green','red-green-dark']){
        await evaluate('document.querySelector('+JSON.stringify('.colors [data-copy="1"] [data-color="'+color+'"]')+').click()');
        await until(preview+'?.configuration?.style?.bodyColor==='+JSON.stringify(color));
        await until(preview+'?.dice?.every(d=>d.cast?.bodyOpacity<1)');
        assert.equal(await evaluate('Boolean(document.querySelector(".constructor-purchase .constructor-color-note"))'),color!=='black');
      }
      await evaluate('sessionStorage.removeItem("abraxdice:set-draft:v2:create")');
    });
    await journey('3D loader holds the layout, reveals the first frame and uses an image on failure',async()=>{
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
        await send('Fetch.enable',{patterns:[{urlPattern:'*/models/set-prototype/*.glb*',requestStage:'Request'}]});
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
        assert.equal(await evaluate('document.querySelector(".hero-object [data-hero-orbit]")?.dataset.heroOrbit'),'ribbon');
        assert.equal(await evaluate('document.querySelectorAll(".hero-object canvas").length'),1);
        assert.equal((await loader()).active,'false');
        await viewport(390,844);
        await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
        await send('Network.setBlockedURLs',{urls:['*/models/set-prototype/*.glb*']});
        await open('');
        await until('document.querySelector(".hero-object [data-model]")?.dataset.state==="fallback" && document.querySelector(".hero-object [data-model] img")?.naturalWidth>0');
        assert.equal((await loader()).active,'false');
        assert.equal(await evaluate('document.querySelector(".hero-object [data-model]").getAttribute("aria-busy")'),'false');
        assert.equal(await evaluate('document.querySelectorAll(".hero-object [data-hero-orbit] img").length'),7);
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
    await journey('public routes and real model assets load',async()=>{
      for(const route of ['', 'catalog/', 'constructor/', 'configure/', 'cart/', 'contacts/', 'delivery/', 'production/', 'product/?item=green', 'terms/', 'cookies/', 'consent/']) {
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
    const sceneEvaluate = evaluate;
    const sceneUntil = until;
    const step = n => until('location.pathname.endsWith("/constructor/") && document.querySelector("[data-dice-set-constructor]")?.dataset.step==='+JSON.stringify(String(n))+' && document.querySelector("[data-dice-set-constructor]")?.dataset.ready==="true"');
    const key = async (name,code) => {
      await send('Input.dispatchKeyEvent',{type:'keyDown',key:name,code:name,windowsVirtualKeyCode:code});
      await send('Input.dispatchKeyEvent',{type:'keyUp',key:name,code:name,windowsVirtualKeyCode:code});
    };
    async function sceneSelect(kind,id) {
      const selector={color:'.colors',shape:'.shape-options',font:'.font-options',ink:'.ink-options',filler:'.filler-options'}[kind];
      const root='document.querySelector('+JSON.stringify(selector)+')';
      await sceneUntil(root+' && !'+root+'.closest("[inert]")');
      await sceneEvaluate(root+'.focus({preventScroll:true})');
      await sceneUntil('document.activeElement==='+root);
      const target=await sceneEvaluate('Number('+root+'.querySelector("[role=option][data-'+kind+'='+id+']").dataset.index)');
      const selected=i=>root+'.querySelector('+JSON.stringify('[role=option][data-index="'+i+'"]')+')?.getAttribute("aria-selected")==="true"';
      await key('Home',36); await sceneUntil(selected(0));
      if(await sceneEvaluate(root+'.dataset.layout==="grid"')){
        for(let row=0;row<Math.floor(target/2);row++)await key('ArrowDown',40);
        if(target%2)await key('ArrowRight',39);
        await sceneUntil(selected(target));return;
      }
      const vertical=await sceneEvaluate(root+'.getAttribute("aria-orientation")==="vertical"');
      for(let i=1;i<=target;i++){await key(vertical?'ArrowDown':'ArrowRight',vertical?40:39);await sceneUntil(selected(i))}
    }
    const price = async () => Number((await evaluate('document.querySelector("[data-dice-set-constructor] strong[aria-live]").textContent')).replace(/\D/g,''));
    const accent = (color, ink) => until('document.documentElement.dataset.setColor==='+JSON.stringify(color)+' && document.documentElement.dataset.setInk==='+JSON.stringify(ink));
    const preview = async () => {
      await sceneUntil('document.querySelector(".scene .die[data-load-state=ready]") || document.querySelector(".scene .die[data-load-state=fallback] img")?.complete');
      assert.ok(await fits());
    };
    await journey('desktop fillers form a unique two-item grid and keep selection across layouts',async()=>{
      await reset(1440);
      await open('constructor/?stage=5');await step(5);
      await sceneUntil('document.querySelector(".constructor-scene")?.constructorDiagnostics?.fillerLayout==="grid"');
      assert.equal(await sceneEvaluate('document.querySelector(".constructor-scene")?.constructorDiagnostics.filler'),'none');
      for(const motion of ['no-preference','reduce']){
        await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:motion}]});
        for(const [width,height] of [[1440,900],[1280,720],[1024,600]]){
          await viewport(width,height);
          await sceneUntil('document.querySelector(".filler-options").dataset.layout==="grid"');
          const layout=await sceneEvaluate(`(()=>{
            const root=document.querySelector('.filler-options'),bounds=root.getBoundingClientRect();
            return {ids:[...root.querySelectorAll('.picker-item')].map(e=>e.dataset.filler),
              rects:[...root.querySelectorAll('.picker-item')].map(e=>{const r=e.getBoundingClientRect();return {x:r.x,y:r.y,inside:r.left>=bounds.left&&r.right<=bounds.right+.5&&r.top>=bounds.top&&r.bottom<=bounds.bottom+.5}}),
              overflow:root.scrollHeight>root.clientHeight||root.scrollWidth>root.clientWidth};
          })()`);
          assert.deepEqual(layout.ids,['none','foil']);
          assert.equal(layout.overflow,false,`${width}x${height} ${motion}`);
          assert.ok(layout.rects.every(r=>r.inside));
          assert.equal(layout.rects[0].y,layout.rects[1].y);
          assert.ok(layout.rects[0].x<layout.rects[1].x);
        }
      }
      for(const id of ['none','foil']){
        await sceneEvaluate('document.getElementById("filler-'+id+'").click()');
        await sceneUntil('document.querySelector(".constructor-scene")?.constructorDiagnostics.filler==='+JSON.stringify(id));
        assert.equal(await price(),1400);
      }
      await sceneSelect('filler','none');
      await key('ArrowRight',39);await sceneUntil('document.querySelector(".constructor-scene")?.constructorDiagnostics.filler==="foil"');
      await key('ArrowRight',39);assert.equal(await sceneEvaluate('document.querySelector(".constructor-scene")?.constructorDiagnostics.filler'),'foil');
      await key('ArrowLeft',37);await sceneUntil('document.querySelector(".constructor-scene")?.constructorDiagnostics.filler==="none"');
      await key('Home',36);await sceneUntil('document.querySelector(".constructor-scene")?.constructorDiagnostics.filler==="none"');
      await key('End',35);await sceneUntil('document.querySelector(".constructor-scene")?.constructorDiagnostics.filler==="foil"');
      const point=await evaluate(`(()=>{const r=document.querySelector('.filler-options').getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()`);
      await send('Input.dispatchMouseEvent',{type:'mouseWheel',...point,deltaX:0,deltaY:120});
      assert.equal(await sceneEvaluate('document.querySelector(".constructor-scene")?.constructorDiagnostics.filler'),'foil');
      await viewport(390,844);await sceneUntil('document.querySelector(".constructor-scene")?.constructorDiagnostics.fillerLayout==="carousel"');
      assert.equal(await sceneEvaluate('document.querySelector(".constructor-scene")?.constructorDiagnostics.filler'),'foil');
      await viewport(1440,900);await sceneUntil('document.querySelector(".constructor-scene")?.constructorDiagnostics.fillerLayout==="grid"');
      assert.equal(await sceneEvaluate('document.querySelector(".constructor-scene")?.constructorDiagnostics.filler'),'foil');
      assert.equal(await sceneEvaluate('document.querySelectorAll(".filler-options .picker-item").length'),2);
    });

    await journey('mobile dock labels have readable sizes and fit at 320px',async()=>{
      await reset(320);
      for(const width of [320,390,768]){
        await viewport(width);await open('delivery/');
        await evaluate('document.fonts.ready.then(()=>true)');
        const labels=await evaluate('JSON.stringify([...document.querySelectorAll(".mobile-dock a")].filter(e=>e.offsetHeight>0).map(e=>({label:e.textContent,size:parseFloat(getComputedStyle(e).fontSize),fits:e.scrollWidth<=e.clientWidth+1,height:e.offsetHeight})))');
        assert.equal(JSON.parse(labels).length,4);
        const structure=await evaluate(`(()=>{
          const dock=document.querySelector('.storefront-shell > .mobile-dock');
          const mark=dock.querySelector('.mobile-dock-mark'),surface=getComputedStyle(dock,'::before');
          return {order:[...dock.children].map(element=>element.matches('a')?new URL(element.href).pathname:'mark'),
            passive:mark?.tagName==='SPAN'&&mark.tabIndex<0,gradient:surface.backgroundImage,border:surface.borderTopWidth};
        })()`);
        const prefix=new URL(base).pathname.replace(/\/$/,'');
        assert.deepEqual(structure.order.map(path=>path==='mark'?path:path.slice(prefix.length).replace(/\/$/,'')||'/'),
          ['/','/contacts','mark','/constructor','/cart']);
        assert.ok(structure.passive&&structure.border==='0px',JSON.stringify(structure));
        assert.match(structure.gradient,/linear-gradient/);
        assert.ok(JSON.parse(labels).every(e=>e.size>=12&&e.fits&&e.height>=44),labels);
      }
    });
    await journey('legacy moss draft is readable and can be repaired on the last step',async()=>{
      await reset(390);
      await evaluate('sessionStorage.setItem("abraxdice:set-draft:v2:create",JSON.stringify({color:"red",font:"nova-flat",ink:"gold",filler:"moss",d4Variant:0}))');
      await open('constructor/');await step(1);
      await until('document.querySelector(".constructor-scene")?.constructorDiagnostics.filler==="moss"');
      await until('document.body.textContent.includes("Этот наполнитель больше недоступен")');
      for(let n=2;n<=5;n++){await press('Далее');await step(n)}
      assert.equal(await evaluate('document.querySelector(".constructor-purchase > .button-fill").disabled'),true);
      await sceneSelect('filler','foil');
      await until('document.querySelector(".constructor-purchase > .button-fill").disabled===false');
      await until('!document.body.textContent.includes("Этот наполнитель больше недоступен")');
    });

    await journey('constructor response includes its copy before scripts run', async () => {
      const url = new URL('constructor/', base).href;
      const copy = await evaluate('(async () => { const response = await fetch(' + JSON.stringify(url) + ');'
        + ' if (!response.ok) throw Error(response.status); const html = await response.text();'
        + ' const doc = new DOMParser().parseFromString(html, "text/html");'
        + ' return { title: doc.title, steps: doc.querySelector(".desktop-steps").getAttribute("aria-label"),'
        + ' labels: Array.from(doc.querySelectorAll("[data-stage-target]"), node => node.textContent),'
        + ' questions: Array.from(doc.querySelectorAll("#question > span[aria-hidden], #question > .color-question"), node => node.textContent) }; })()');
      assert.deepEqual(copy, {
        title: siteTitle,
        steps: sceneCopy.steps,
        labels: stages.map(stage => stage.label),
        questions: stages.map(stage => stage.question),
      });
    });
    await journey('constructor route uses the approved five-stage scene',async()=>{
      await reset(390);
      await open('constructor/');
      await until('document.querySelector(".constructor-scene")?.constructorDiagnostics?.dice.length===8');
      await until('document.querySelector(".constructor-scene")?.dataset.modelsLoaded==="8"');
      assert.equal(await evaluate('document.querySelectorAll(".scene canvas").length'),1);
      assert.match(await sceneEvaluate('document.querySelector(".constructor-scene")?.dataset.renderPipeline'),/^(cinematic|original)$/);
      assert.equal(await sceneEvaluate('!!document.querySelector("[data-render-controls]")'),false);
      const engraving = await sceneEvaluate(`(() => {
        const die = document.querySelector(".constructor-scene")?.constructorDiagnostics.dice.find(d => d.shape === 'd20');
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
    await journey('distance fade and dim preserve the original dice silhouettes',async()=>{
      await viewport(1440);
      await send('Storage.clearDataForOrigin',{origin:new URL(base).origin,storageTypes:'local_storage'});
      await send('Page.navigate',{url:new URL('constructor/?renderDebug=1',base).href});
      await until('document.querySelector(".constructor-scene")?.dataset.modelsLoaded==="8" && !!document.querySelector("[data-render-controls]")');
      const result=await evaluate(`(() => {
        const panel=document.querySelector('[data-render-controls]');
        const field=name=>panel.querySelector('[data-setting="'+name+'"]');
        const values={fade:Number(field('distanceFade').value),dim:Number(field('distanceDim').value),
          oldBlur:!!panel.querySelector('[data-setting="motion"],[data-setting="dof"],[data-setting="motionGain"],[data-setting="aperture"]')};
        if(document.querySelector(".constructor-scene")?.dataset.renderPipeline!=='cinematic')return values;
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
    await journey('inspection softness only changes dimmed dice pixels',async()=>{
      await reset(1440);
      await open('constructor/?renderDebug=1');
      const diag='document.querySelector(".constructor-scene")?.constructorDiagnostics';
      await until(diag+'?.dice.every(d=>d.cast)&&document.querySelector("[data-render-controls]")');
      await evaluate('document.querySelector(".scene").focus()');
      for(const type of ['keyDown','keyUp'])await send('Input.dispatchKeyEvent',{type,key:'Enter',code:'Enter',windowsVirtualKeyCode:13});
      await until(diag+'.inspectPhase==="inspect"');
      const result=await evaluate(`(()=>{
        if(document.querySelector(".constructor-scene").dataset.renderPipeline!=="cinematic")return {supported:false};
        const panel=document.querySelector('[data-render-controls]');
        const set=(name,value)=>{const control=panel.querySelector('[data-setting="'+name+'"]');if(control.type==='checkbox')control.checked=value;else control.value=String(value);control.dispatchEvent(new Event('input',{bubbles:true}))};
        const source=document.querySelector('.scene canvas'),canvas=document.createElement('canvas');
        // Isolate inspection softness from independent optical blur and distance opacity.
        set('adaptive',false);set('bloom',false);set('depthOfField',false);set('distance',false);
        canvas.width=source.width;canvas.height=source.height;
        const ctx=canvas.getContext('2d',{willReadFrequently:true});
        const capture=()=>{ctx.clearRect(0,0,canvas.width,canvas.height);ctx.drawImage(source,0,0);return ctx.getImageData(0,0,canvas.width,canvas.height).data};
        set('inspectionBlur',0);const before=capture();
        set('inspectionBlur',1.5);const after=capture();
        let changed=0,heroChanged=0,alphaChanged=0;
        for(let i=0;i<before.length;i+=4){
          const x=(i/4%canvas.width)/canvas.width,y=Math.floor(i/4/canvas.width)/canvas.height;
          if(before[i+3]!==after[i+3])alphaChanged++;
          if(before[i]!==after[i]||before[i+1]!==after[i+1]||before[i+2]!==after[i+2]){
            changed++;if(Math.abs(x-.5)<.12&&Math.abs(y-.5)<.12)heroChanged++;
          }
        }
        return {supported:true,changed,heroChanged,alphaChanged,covered:before.filter((v,i)=>i%4===3&&v>0).length};
      })()`);
      assert.ok(result.supported,'postprocessing required for this visual check');
      assert.ok(result.covered>0,'the pixel comparison contains rendered dice');
      assert.ok(result.changed>10,JSON.stringify(result));
      assert.equal(result.heroChanged,0,JSON.stringify(result));
      assert.equal(result.alphaChanged,0,JSON.stringify(result));
      console.log('INSPECT_SOFTNESS',result);
    });
    await journey('legacy constructor links preserve step, preset, edit and fragment',async()=>{
      await reset(390);
      for(const query of ['?step=2&preset=green#preview','?step=4&edit=missing-id']) {
        await send('Page.navigate',{url:new URL('configure/'+query,base).href});
        await until('location.pathname.endsWith("/constructor/") && location.search+location.hash==='+JSON.stringify(query));
        await step(Number(new URLSearchParams(query.split('#')[0]).get('step'))===4?5:2);
      }
    });
    await journey('order steps use dotted curved connectors on home and delivery', async () => {
      for (const route of ['', 'delivery/']) {
        await reset(1440);
        await open(route);
        await exists('.how-to-buy-step:nth-child(4)');
        for (const [width, across, down] of [[1440,3,0],[768,2,0],[390,0,3]]) {
          await viewport(width);
          await until('(() => {const count = selector => [...document.querySelectorAll(selector)].filter(node => node.getBoundingClientRect().width > 0).length; return count(".order-connector-across") === ' + across + ' && count(".order-connector-down") === ' + down + ';})()');
          assert.equal(await evaluate('getComputedStyle(document.querySelector(".how-to-buy-step"),"::after").content'), 'none');
          assert.ok(await evaluate('[...document.querySelectorAll(".order-connector path")].every(path => /[QC]/.test(path.getAttribute("d")) && getComputedStyle(path).strokeDasharray !== "none")'));
          assert.ok(await fits());
        }
      }
    });
    await journey('delivery route and legacy link',async()=>{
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
      await exists('main .benefits .home-bento');
      await exists('main .ready-made-sets');
      await exists('main .how-to-buy');
      await exists('a[href$="/delivery/"]');
      assert.equal(await evaluate('Array.from(document.querySelectorAll("a[href]")).some(a=>new URL(a.href).pathname.endsWith("/production/"))'),false);
    });

    await journey('verified catalog photos keep exact product identity and the six-die exception', async()=>{
      await reset(390); await viewport(390,844);
      await open('catalog/');
      await until('document.querySelectorAll(".product-grid [data-media-relation=verified-set]").length===7');
      assert.ok(await evaluate('[...document.querySelectorAll(".product-grid [data-media-relation=verified-set] img")].every(i=>i.src.includes("/photos/launch-2026/"))'));
      await open('product/?item=blue'); await heading('Синий');
      await until('document.querySelector(".product-detail-main")?.dataset.mediaId==="launch-blue"');
      assert.ok(await fits());
      await send('Network.enable'); await send('Network.setCacheDisabled',{cacheDisabled:true});
      try {
        await send('Network.setBlockedURLs',{urls:['*/photos/launch-2026/*.jpg']});
        await open('product/?item=blue');
        await until('document.querySelector(".product-detail-gallery [role=status]")?.textContent.includes("недоступно")');
      } finally {
        await send('Network.setBlockedURLs',{urls:[]});
        await send('Network.setCacheDisabled',{cacheDisabled:false});
      }
      await open('product/?item=red-white'); await heading('Красно-белый');
      await absent('.product-detail-examples');
      await press('В корзину'); await atCart(); await count(1);
      assert.match(await cartLine(),/Красно-белый.*6 кубиков без D%/s);
      assert.equal(await total(),1200);
    });
    await journey('product content keeps purchase identity separate from optional form examples', async()=>{
      for(const width of [1440,390,320]){
        await reset(width);await viewport(width,844);await open('product/?item=red');await heading('Красный');
        if(pagesReview) {
          await exists('.product-detail-content [data-review-contact][aria-disabled="true"]');
          await absent('.product-detail-content a[href^="https://t.me/abrax_mgmt"]');
        } else {
          await exists('.product-detail-content a.button[href*="?text="]');
          assert.ok(await evaluate('getComputedStyle(document.querySelector(".product-detail-content a.button")).backgroundColor!=="rgba(0, 0, 0, 0)" && getComputedStyle(document.querySelector(".product-detail-content > button")).backgroundColor==="rgba(0, 0, 0, 0)"'), 'Telegram is the filled action and cart is secondary');
          assert.ok(await evaluate('new URL(document.querySelector(".product-detail-content a.button").href).searchParams.get("text").includes("Красный» (red)")'));
        }
        await absent('.product-detail-examples,.product-detail-content a[href*=preset],.detail-delivery,.product-detail-content details');
        assert.equal(await evaluate('document.querySelector(".product-detail-gallery .product-detail-main").dataset.mediaId'),'launch-red');
        assert.equal(await evaluate('document.querySelectorAll(".product-detail-gallery button[data-media-id=pouches]").length'),1);
        assert.doesNotMatch(await evaluate('document.querySelector(".product-detail-content").innerText'),/Наличие уточняется|Набор из 7 кубиков|Эпоксидная смола/);
        assert.ok(await fits());
      }
    });
    await journey('cart centers the empty state with no panel, breadcrumbs or footer', async()=>{
      for(const width of [1440,768,390]){
        await reset(width); await open('cart/');
        await headingEmptyCart();
        assert.equal(await evaluate('!!document.querySelector(".cart-page .breadcrumbs, .cart-back, .site-aurora")'), false);
        assert.ok(await evaluate('(()=>{const h=document.querySelector(".cart-page h1"),p=document.querySelector(".cart-page .empty-state");const top=h.getBoundingClientRect(),box=p.getBoundingClientRect();return Math.abs(top.left+top.right-box.left-box.right)<2&&box.top>=top.bottom&&box.top-top.bottom<40&&parseFloat(getComputedStyle(p.querySelector("h2")).fontSize)<parseFloat(getComputedStyle(h).fontSize)&&parseFloat(getComputedStyle(p).borderTopWidth)===0&&getComputedStyle(p).backgroundColor==="rgba(0, 0, 0, 0)"&&!document.querySelector(".footer")&&document.querySelector(".cart-main").clientHeight>=document.querySelector(".storefront-scroll").clientHeight})()'));
        assert.ok(await fits());
      }
    });
    await journey('catalog, product, quantity, reload, and honest checkout',async()=>{
      await reset(); await open('catalog/');
      await until('Array.from(document.querySelectorAll("a")).some(e=>e.getAttribute("aria-label")==="Открыть товар: Зелёный" && e.href.includes("item=green"))');
      await press('Открыть товар: Зелёный'); await heading('Зелёный');
      await press('В корзину'); await atCart(); await count(1);
      assert.match(await cartLine(),/Набор из 7 кубиков/);
      assert.equal(await total(),1400);
      await press('Увеличить количество наборов'); await count(2);
      assert.equal(await total(),2800);
      await send('Page.reload'); await atCart(); await count(2);
      assert.equal(await total(),2800);
      if(pagesReview) {
        await absent('.checkout-actions a[href="https://t.me/abrax_mgmt"]');
        await press('Посмотреть оформление'); await heading('Оформление заказа');
        await exists('#demo-contact-title');
        await absent('form');
        assert.equal(await evaluate('document.querySelectorAll(".checkout-form input:disabled").length'),5);
        assert.match(await evaluate('document.body.innerText'),/Это прототип\. Данные не принимаются/);
        await press('Посмотреть оплату'); await heading('Оплата заказа');
        assert.ok(await evaluate('[...document.querySelectorAll("button")].find(b=>b.textContent.trim()==="Оплатить")?.disabled'));
        await absent('input');
        await press('Вернуться к оформлению'); await heading('Оформление заказа');
        await press('Вернуться в корзину'); await heading('Корзина');
        assert.equal(await total(),2800);
      } else {
        await exists('.checkout-actions a[href^="https://t.me/abrax_mgmt?text="]');
        await press('Демо оформления'); await heading('Оформление заказа');
        await exists('form#set-checkout');
        await exists('.checkout-actions a[href^="https://t.me/abrax_mgmt?text="]');
        await until('document.activeElement?.textContent === "Оформление заказа"');
        for(const field of ['name','email','phone','address']) await exists(`#set-checkout [name=${field}][required]`);
        await exists('#set-checkout input[type=checkbox][required]');
        await evaluate('document.querySelector("#set-checkout input[type=checkbox]").focus()');
        await send('Input.dispatchKeyEvent',{type:'rawKeyDown',key:' ',code:'Space',windowsVirtualKeyCode:32});
        await send('Input.dispatchKeyEvent',{type:'keyUp',key:' ',code:'Space',windowsVirtualKeyCode:32});
        await until('document.querySelector("#set-checkout input[type=checkbox]").checked');
        assert.ok(await evaluate('document.querySelector("button[form=set-checkout]").disabled'));
        assert.match(await evaluate('document.body.innerText'),/Приём заказов на сайте пока не открыт/);
        await evaluate(`(() => {
          const input = document.querySelector('#set-checkout [name=name]');
          Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, 'Тест');
          input.dispatchEvent(new Event('input', { bubbles: true }));
        })()`);
        await press('Вернуться в корзину'); await heading('Корзина');
        await exists('.checkout-actions a[href^="https://t.me/abrax_mgmt?text="]');
        await press('Демо оформления'); await heading('Оформление заказа');
        assert.equal(await evaluate('document.querySelector("#set-checkout [name=name]").value'), 'Тест');
        assert.equal(await total(),2800);
        await press('Вернуться в корзину'); await heading('Корзина');
      }
      await press('Уменьшить количество наборов'); await count(1);
      await press('Уменьшить количество наборов'); await count(0); await heading('Корзина');
      await until('document.body.innerText.includes("Пока ничего нет")');
    });
    await journey('checkout examples are labeled, fit every breakpoint and never submit an order', async()=>{
      await reset(390);await open('cart/');await headingEmptyCart();
      const states=[['loading','Загружаем корзину'],['success','Спасибо за заявку'],['failure','Не удалось отправить заявку'],['validation','Проверьте данные'],['sending','Отправляем заявку']];
      for(const width of [1440,768,390,320]){
        await viewport(width);
        for(const [state,title] of states){
          await open('cart/?preview='+state);
          await until('document.querySelector(".checkout-status")?.dataset.state==='+JSON.stringify(state)+' && !!document.querySelector(".checkout-preview-label")');
          assert.equal(await evaluate('document.querySelector("#checkout-status-title").textContent'),title);
          assert.equal(await evaluate('document.querySelector(".checkout-preview-label").textContent'),'Демонстрация сценария');
          assert.ok(await fits(),width+' '+state);
          assert.equal(await evaluate('!!document.querySelector("button[form=set-checkout]:not([disabled])")'),false);
        }
        for(const route of ['checkout/','payment/']){
          await open(route);assert.ok(await fits(),width+' '+route);
          assert.ok(await evaluate('document.querySelector("main").textContent.includes("Это прототип")'));
          assert.equal(await evaluate('!!document.querySelector("main button[type=submit]:not([disabled]), main input:not([disabled]), main textarea:not([disabled])")'),false);
        }
      }
    });
    await journey('mobile set configuration, persisted style, price, editing and removal',async()=>{
      await reset(390); await open('constructor/'); await step(1);
      await sceneUntil('document.querySelector(".constructor-scene")?.constructorDiagnostics?.dice.length===8');
      assert.equal(await sceneEvaluate('document.querySelectorAll(".scene .die:not([hidden])").length'),7);
      await accent('red','gold');
      const themeColors = () => evaluate('(() => { const root = getComputedStyle(document.documentElement); return { background: getComputedStyle(document.body).backgroundColor, surface: (() => { const el = document.createElement("div"); el.style.backgroundColor = "var(--clr-surface-card)"; document.body.append(el); const color = getComputedStyle(el).backgroundColor; el.remove(); return color; })(), aurora: root.getPropertyValue("--aurora-primary") }; })()');
      const redTheme=await themeColors();
      await sceneSelect('color','blue');await accent('blue','gold');
      const blueTheme=await themeColors();
      assert.equal(blueTheme.background,redTheme.background);
      assert.equal(blueTheme.surface,redTheme.surface);
      assert.notEqual(blueTheme.aurora,redTheme.aurora);
      assert.equal(await price(),1400);await preview();
      await press('Далее');await step(2);
      await sceneUntil('document.querySelector(".constructor-scene")?.constructorDiagnostics.configuration.forms.d4==="crystal"');
      await sceneSelect('shape','pyramid');await sceneUntil('document.querySelector(".constructor-scene")?.constructorDiagnostics.configuration.forms.d4==="pyramid"');
      await press('Далее');await step(3);
      await sceneSelect('font','avqest');await sceneUntil('document.querySelector(".constructor-scene")?.constructorDiagnostics.font==="avqest"');
      await press('Далее');await step(4);
      await sceneSelect('ink','silver');await accent('blue','silver');
      await press('Далее');await step(5);await sceneSelect('filler','foil');
      await sceneUntil('document.querySelector(".constructor-scene")?.constructorDiagnostics.configuration.style.filler==="foil"');
      await until('document.querySelector("[data-dice-set-constructor] strong[aria-live]")?.textContent.replace(/\\D/g,"")==="1400"');
      assert.equal(await price(),1400);assert.ok(await fits());
      await send('Page.reload');await step(5);await accent('blue','silver');
      await sceneUntil('document.querySelector(".constructor-scene")?.constructorDiagnostics.configuration.style.filler==="foil" && document.querySelector(".constructor-scene")?.constructorDiagnostics.configuration.forms.d4==="pyramid"');
      assert.equal(await price(),1400);
      await press('В корзину');await atCart();await count(1);
      assert.match(await cartLine(),/Синий.*AvQest.*Серебро.*Поталь.*Стела/);
      assert.equal(await total(),1400);assert.ok(await fits());
      const originalId=await evaluate('document.querySelector("main article").dataset.cartId');
      await press('Изменить набор:',true);await step(1);
      await sceneSelect('color','green');await accent('green','silver');
      for(let n=2;n<=5;n++){await press('Далее');await step(n)}
      await press('Сохранить изменения');await atCart();await count(1);
      assert.match(await cartLine(),/Зелёный.*AvQest.*Серебро.*Поталь.*Стела/);
      assert.equal(await evaluate('document.querySelector("main article").dataset.cartId'),originalId);
      assert.equal(await total(),1400);
      await send('Page.reload');await atCart();await count(1);await accent('green','silver');
      await press('Удалить набор:',true);await count(0);
      await until('document.body.innerText.includes("Пока ничего нет")');
      await send('Page.reload');await count(0);
      await until('document.body.innerText.includes("Пока ничего нет")');
    });
    await journey('preset draft is session-scoped, survives reload and leaves the ready-made product unchanged',async()=>{
      await reset(390); await open('product/?item=green'); await heading('Зелёный');
      assert.doesNotMatch(await evaluate('document.body.innerText'),/Наличие уточняется/);
      await open('constructor/?preset=green'); await step(1); await accent('green','gold');
      await sceneSelect('color','blue'); await accent('blue','gold');
      await send('Page.reload'); await step(1); await accent('blue','gold');
      await open('product/?item=green'); await heading('Зелёный');
      await until('document.querySelector(".product-detail-main")?.dataset.mediaId==="launch-green"');
      await open('constructor/'); await step(1); await accent('red','gold');
      assert.equal(await evaluate('Object.keys(localStorage).some(key=>key.startsWith("abraxdice:set-draft"))'),false);
      assert.ok(await evaluate('Object.keys(sessionStorage).some(key=>key.startsWith("abraxdice:set-draft"))'));
    });
    await journey('desktop set remains complete; responsive sizes fit',async()=>{
      await reset();await open('constructor/?step=2');await step(2);await preview();
      const shapeIcons = `[...document.querySelectorAll(".shape-option")].map(option=>{
        const icon=option.querySelector(".shape-choice-icon"), label=icon?.nextElementSibling;
        return [option.getAttribute("aria-label"),icon?.src.split("/").at(-1),Boolean(icon?.naturalWidth),icon?.getBoundingClientRect().right<label?.getBoundingClientRect().left];
      })`;
      const expectedShapeIcons = [['Кристалл','d4-crystal.png',true,true],['Стела','d4.png',true,true]];
      await sceneUntil(`[...document.querySelectorAll(".shape-choice-icon")].length===2 && [...document.querySelectorAll(".shape-choice-icon")].every(icon=>icon.complete&&icon.naturalWidth===256)`);
      assert.deepEqual(await sceneEvaluate(shapeIcons),expectedShapeIcons);
      assert.equal(await sceneEvaluate('document.querySelector(".constructor-scene")?.constructorDiagnostics.dice.length'),8);
      assert.equal(await sceneEvaluate('document.querySelectorAll(".scene canvas").length'),1);
      await sceneSelect('shape','pyramid');await sceneUntil('document.querySelector(".constructor-scene")?.constructorDiagnostics.configuration.forms.d4==="pyramid"');
      for(const [w,h] of [[320,800],[390,844],[768,1024],[844,390],[1024,768],[1440,900]]){
        await viewport(w,h);await until('innerWidth==='+w);assert.ok(await fits(),w+'x'+h+': page overflows');
        assert.ok(await sceneEvaluate('document.documentElement.scrollWidth<=innerWidth'),w+'x'+h+': scene overflows');
        if(w===390) assert.deepEqual(await sceneEvaluate(shapeIcons),expectedShapeIcons);
      }
      assert.ok(await evaluate('document.querySelector(".constructor-stage-summary").getBoundingClientRect().width>0'));
      await viewport(390,844);
      assert.equal(await evaluate('document.querySelector(".constructor-stage-summary > p").textContent'), stages[1].question);
      await absent('.constructor-stage-summary button,.constructor-stage-summary summary');
      await viewport(1440,900);await open('constructor/?stage=5');await step(5);await preview();
      const beforeRandom=await sceneEvaluate('document.querySelector(".constructor-scene")?.constructorDiagnostics.configuration.style.bodyColor');
      const actions=await evaluate('[...document.querySelectorAll(".constructor-purchase .button")].filter(button => button.offsetWidth).map(button => [getComputedStyle(button).color, Math.round(button.getBoundingClientRect().height)])');
      assert.deepEqual(actions, [['rgb(255, 255, 255)',76]]);
      assert.ok(await evaluate('(()=>{const e=[...document.querySelectorAll(".constructor-back,.constructor-stage-summary,.constructor-purchase .button-fill")];return e.length===3&&new Set(e.map(n=>getComputedStyle(n).backgroundColor)).size===1&&new Set(e.map(n=>Math.round(n.getBoundingClientRect().top))).size===1})()'));
      assert.ok(await evaluate('!!document.querySelector(".home-sidebar .constructor-random")'));
      assert.ok(await evaluate('document.querySelector(".constructor-random").getBoundingClientRect().right < innerWidth/2 && document.querySelector(".constructor-purchase .button-fill").getBoundingClientRect().left > innerWidth/2'));
      await press('Случайный набор');
      await sceneUntil('document.querySelector(".constructor-scene")?.constructorDiagnostics.configuration.style.bodyColor!=='+JSON.stringify(beforeRandom));
      await step(5);
      await viewport(390,844);
      assert.equal(await evaluate('document.querySelector(".constructor-random").getBoundingClientRect().width'),0);
      await viewport(1440,900);await open('constructor/?stage=4');await step(4);await preview();
      await sceneSelect('ink','silver');
      await sceneUntil('document.documentElement.dataset.setInk==="silver"');
      assert.notEqual(await sceneEvaluate('getComputedStyle(document.documentElement).getPropertyValue("--clr-accent").trim()'),await sceneEvaluate('getComputedStyle(document.documentElement).getPropertyValue("--set-color").trim()'));
      assert.equal(await sceneEvaluate('(() => {const node=document.createElement("span");node.style.color="var(--clr-accent)";document.body.appendChild(node);const color=getComputedStyle(node).color;node.remove();return color;})()'),'rgb(255, 255, 255)');
      assert.equal(await sceneEvaluate('getComputedStyle(document.documentElement).getPropertyValue("--marker-color").trim()'),'#c4c8ce');
    });
    await journey('mobile cookie notice and ignored legacy light theme',async()=>{
      await fresh(320);
      assert.equal(await evaluate('document.documentElement.dataset.theme'),'dark');
      assert.ok(await evaluate('(() => {const r=document.querySelector('+JSON.stringify(notice)+').getBoundingClientRect();return r.left>=0&&r.right<=innerWidth&&r.bottom<=innerHeight;})()'));
      await press('О cookies');await until('location.pathname.endsWith("/cookies/")');
      await dismissNotice();await absent(notice);
      await viewport(1440);await open('catalog/');
      await absent('.theme-toggle');
      await evaluate('localStorage.setItem("abraxdice:theme","light")');
      await send('Page.reload');await until('document.documentElement.dataset.theme==="dark" && document.readyState!=="loading"');
      await evaluate('localStorage.setItem("abraxdice:theme","dark")');
      await send('Page.reload');await until('document.documentElement.dataset.theme==="dark" && document.readyState!=="loading"');
      assert.equal(await evaluate('!!document.querySelector('+JSON.stringify(notice)+')'),false);
    });
    await journey('saved set cart migrates old shape names without importing old single dice',async()=>{
      await reset();
      const legacy = { id:'legacy-set', quantity:2, config:{ color:'clear', font:'avqest', ink:'silver', filler:'none', forms:{d4:'crystal',d6:'cube',d8:'standard',d10:'standard',d12:'standard',d20:'standard','d%':'standard'} } };
      await evaluate('localStorage.setItem("abraxdice:set-cart:v1", '+JSON.stringify(JSON.stringify([legacy]))+')');
      await evaluate('localStorage.setItem("rollform:cart:v1", "single-die-legacy")');
      await open('cart/'); await atCart(); await count(2);
      assert.equal(await total(),2800);
      assert.match(await cartLine(),/Стела/);
      await until('JSON.parse(localStorage.getItem("abraxdice:set-cart:v1"))?.[0]?.config?.schemaVersion === 2');
      assert.equal(await evaluate('JSON.parse(localStorage.getItem("abraxdice:set-cart:v1"))[0].config.forms.d8'),'octahedron');
      assert.equal(await evaluate('JSON.parse(localStorage.getItem("abraxdice:set-cart:v1"))[0].config.forms.d4'),'pyramid');
      await send('Page.reload'); await atCart(); await count(2);
      assert.match(await cartLine(),/Стела/);
      assert.equal(await total(),2800);
      assert.equal(await evaluate('localStorage.getItem("rollform:cart:v1")'),'single-die-legacy');
      await evaluate('localStorage.removeItem("rollform:cart:v1")');
    });
    const reloadDocument = async () => {
      await evaluate('window.__commerceBeforeReload = true');
      await send('Page.reload');
      await until('!window.__commerceBeforeReload && document.readyState !== "loading"');
    };
    for (const storage of ['sessionStorage','localStorage']) {
      await journey(storage+' refusal preserves a set through the buyer journey',async()=>{
        await reset(390);
        const { identifier } = await send('Page.addScriptToEvaluateOnNewDocument',{source:`for (const method of ['getItem','setItem','removeItem','clear']) { const original = Storage.prototype[method]; Storage.prototype[method] = function(...args) { if (this === window.${storage}) throw new DOMException('Storage denied', 'SecurityError'); return original.apply(this,args) } }`});
        try {
          if (storage === 'localStorage') {
            await open('product/?item=green'); await heading('Зелёный');
            await exists(notice); await dismissNotice(); await absent(notice);
          } else {
            await open('constructor/'); await step(1);
            await sceneSelect('color','blue'); await accent('blue','gold');
            await press('Далее'); await step(2);
            await press('Далее'); await step(3);
            await press('Далее'); await step(4);
            await press('Далее'); await step(5);
          }
          await press('В корзину'); await atCart(); await count(1);
          const expected = 1400;
          assert.equal(await total(),expected);
          await press('Увеличить количество наборов'); await count(2);
          assert.equal(await total(),2*expected);
          await reloadDocument();
          await atCart(); await count(2); assert.equal(await total(),2*expected);
          if (storage === 'localStorage') {
            await until('document.querySelector("main [role=status]")?.textContent.includes("временная")');
          }
        } finally {
          await send('Page.removeScriptToEvaluateOnNewDocument',{identifier});
        }
      });
    }
    await journey('a denied cart read cannot overwrite previously saved items',async()=>{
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
        await open('product/?item=green'); await heading('Зелёный');
        await absent(notice);
        await press('В корзину'); await atCart(); await count(1);
        assert.equal(await total(),1400);
        assert.equal(await evaluate('window.readProtectedCart()'),raw);
      } finally { await send('Page.removeScriptToEvaluateOnNewDocument',{identifier}); }
      // Recover normal access in the same tab: do not merge over the saved cart.
      await reloadDocument(); await atCart(); await count(1); assert.equal(await total(),1400);
      assert.equal(await evaluate('localStorage.getItem("abraxdice:set-cart:v1")'),raw);
      // A new tab session restores the untouched persistent cart.
      await evaluate('sessionStorage.removeItem("abraxdice:set-cart:temporary:v1")');
      await reloadDocument(); await atCart(); await count(2); assert.equal(await total(),2800);
    });
    await journey('a denied cart write uses a separate temporary cart without changing saved items',async()=>{
      await reset(390);
      const raw = JSON.stringify([{id:'protected-write',quantity:1,config:{color:'red',font:'nova-flat',ink:'gold',filler:'none',d4Variant:0}}]);
      await evaluate('localStorage.setItem("abraxdice:set-cart:v1", '+JSON.stringify(raw)+')');
      const {identifier} = await send('Page.addScriptToEvaluateOnNewDocument',{source:`const originalCartWrite = Storage.prototype.setItem;
        Storage.prototype.setItem = function(key,value) { if(this === localStorage && key === 'abraxdice:set-cart:v1') throw new DOMException('Write denied','QuotaExceededError'); return originalCartWrite.call(this,key,value); };`});
      try {
        await open('cart/'); await atCart(); await count(1); assert.equal(await total(),1400);
        await press('Увеличить количество наборов'); await count(2); assert.equal(await total(),2800);
        await reloadDocument(); await atCart(); await count(2); assert.equal(await total(),2800);
        assert.equal(await evaluate('localStorage.getItem("abraxdice:set-cart:v1")'),raw);
      } finally { await send('Page.removeScriptToEvaluateOnNewDocument',{identifier}); }
    });
    await journey('both stores denied: current document is usable but reload cannot restore the cart',async()=>{
      await reset(390);
      const {identifier} = await send('Page.addScriptToEvaluateOnNewDocument',{source:`for (const method of ['getItem','setItem','removeItem','clear']) Storage.prototype[method] = function() { throw new DOMException('Storage denied', 'SecurityError') };`});
      try {
        await open('catalog/'); await exists(notice); await dismissNotice(); await absent(notice);
        await press('Добавить в корзину:',true); await count(1);
        await reloadDocument(); await exists(notice); await count(0);
        await open('cart/'); await headingEmptyCart(); await count(0);
        await until('document.querySelector("main [role=status]")?.textContent.includes("не сохранится")');
      } finally { await send('Page.removeScriptToEvaluateOnNewDocument',{identifier}); }
    });
    await journey('all public pages share the same sidebar, mobile drawer and docked cookies', async()=>{
      for (const [width,height] of [[1440,900],[390,844]]) {
        await fresh(width);await viewport(width,height);
        for (const route of ['catalog/','product/?item=red','cart/','contacts/','delivery/','cookies/']) {
          await open(route);await exists('.cookie-notice');
          const areas=await evaluate('(()=>{const q=s=>document.querySelector(s),r=s=>q(s).getBoundingClientRect();const scroll=r(".storefront-scroll"), notice=r(".cookie-notice");return {rail:r(".home-sidebar").width, cart:r(".topbar-cart").width, dock:r(".storefront-shell > .mobile-dock").width, notice:[notice.top,notice.bottom],scroll:[scroll.top,scroll.bottom], notices:document.querySelectorAll(".cookie-notice").length, fits:document.documentElement.scrollWidth===innerWidth};})()');
          assert.ok(areas.fits&&areas.notices===1,JSON.stringify({route,width,areas}));
          if(width===1440) {
            assert.ok(areas.rail>0&&areas.cart>0&&!areas.dock&&Math.abs(areas.notice[1]-height)<1&&areas.notice[0]>=areas.scroll[1]);
          } else {
            assert.ok(!areas.rail&&!areas.cart&&areas.dock>0&&areas.notice[1]<=areas.scroll[0]);
            await evaluate('document.querySelector(".storefront-shell > .mobile-menu-trigger").click()');
            await until('document.querySelector(".home-drawer")?.matches(":modal")');
            await evaluate('document.querySelector(".home-drawer .mobile-menu-trigger").click()');
            await until('!document.querySelector(".home-drawer").open');
          }
        }
        await open('catalog/');
        await press('Добавить в корзину:',true);
        await open('cart/');
        await atCart();
        await press(pagesReview ? 'Посмотреть оформление' : 'Демо оформления');await heading('Оформление заказа');
        await until('!!document.querySelector(".storefront-scroll .checkout-form")&&!!document.querySelector(".cookie-notice")');
        if(pagesReview) { await absent('form');assert.equal(await evaluate('document.querySelectorAll(".checkout-form input:disabled").length'),5); }
        await press('Вернуться в корзину');await heading('Корзина');
      }
    });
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
