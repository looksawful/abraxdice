import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawn} from 'node:child_process';
import {evaluationValue,waitForValue,localBase} from './browser-assertions.mjs';

const executable=process.env.CHROME_PATH||[
 'C:/Program Files/Google/Chrome/Application/chrome.exe',
 '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome','/usr/bin/google-chrome','/usr/bin/chromium'
].find(existsSync);
const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));

test('constructor input works at fractional desktop snap positions', {timeout:180000}, async t=>{
 const base=process.env.ABRAXDICE_PREVIEW_URL||new URL('constructor/',await localBase(t)).href;
 assert.ok(executable,'Set CHROME_PATH to Chrome or Opera; run npm run build');
 const profile=mkdtempSync(join(tmpdir(),'abraxdice-input-'));
 const browser=spawn(executable,['--headless=new','--remote-debugging-port=0','--user-data-dir='+profile,
 '--no-first-run','--disable-extensions','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','about:blank'],{stdio:'ignore',windowsHide:true});
 let socket;
 try{
  const file=join(profile,'DevToolsActivePort');
  for(let i=0;i<100&&!existsSync(file);i++)await delay(100);
  const endpoint='http://127.0.0.1:'+Number(readFileSync(file,'utf8').split(/\r?\n/)[0]);
  let page;
  for(let i=0;i<20&&!page;i++){
   page=(await(await fetch(endpoint+'/json/list')).json()).find(x=>x.type==='page');
   if(!page)await delay(100);
  }
  if(!page)page=await(await fetch(endpoint+'/json/new?about:blank',{method:'PUT'})).json();
  socket=new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((ok,bad)=>{socket.onopen=ok;socket.onerror=bad});
  let id=0;const calls=new Map(),errors=[];
  socket.onmessage=e=>{
   const m=JSON.parse(e.data);
   if(m.id){const f=calls.get(m.id);calls.delete(m.id);if(f)m.error?f.bad(Error(JSON.stringify(m.error))):f.ok(m.result)}
   else if(m.method==='Runtime.exceptionThrown')errors.push(m.params.exceptionDetails.exception?.description||m.params.exceptionDetails.text);
  };
  const send=(method,params={})=>new Promise((ok,bad)=>{calls.set(++id,{ok,bad});socket.send(JSON.stringify({id,method,params}))});
  const evaluate=async expression=>evaluationValue(await send('Runtime.evaluate',{expression,returnByValue:true}));
  const until=expression=>waitForValue(evaluate,expression,{attempts:100,check:()=>assert.deepEqual(errors,[]),onTimeout:async()=>JSON.stringify(await evaluate('({trace:window.inputTrace,focus:document.hasFocus(),visibility:document.visibilityState,y:document.querySelector(".constructor-scroll").scrollTop,color:document.querySelector(".constructor-scene")?.constructorDiagnostics.selected[0],colorX:document.querySelector(".colors").scrollLeft,colorHit:(()=>{const r=document.querySelector(".colors").getBoundingClientRect();return document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.outerHTML.slice(0,200)})(),stage:document.querySelector(".constructor-scene")?.constructorDiagnostics.scrollState,filler:document.querySelector(".constructor-scene")?.constructorDiagnostics.filler,x:document.querySelector(".filler-options").scrollLeft,rect:[...document.querySelectorAll(".filler-option")].map(e=>[e.dataset.filler,e.getBoundingClientRect().x]),hit:(()=>{const r=document.querySelector(".filler-options").getBoundingClientRect();return document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.outerHTML.slice(0,200)})()})'))});
  await send('Runtime.enable');await send('Page.enable');await send('Page.bringToFront');await send('Emulation.setFocusEmulationEnabled',{enabled:true});
  await send('Page.addScriptToEvaluateOnNewDocument',{source:`try{localStorage.setItem('abraxdice:cookie-notice:v1','1')}catch{}`});
  await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'no-preference'}]});
  await send('Emulation.setDeviceMetricsOverride',{width:1280,height:779,deviceScaleFactor:1.25,mobile:false});
  // Hold real model requests to observe the loading and partial-success states.
  const paused=[];
  const onPaused=e=>{const m=JSON.parse(e.data);if(m.method==='Fetch.requestPaused')paused.push(m.params)};
  socket.addEventListener('message',onPaused);
  await send('Network.enable');
  await send('Network.setCacheDisabled',{cacheDisabled:true});
  await send('Fetch.enable',{patterns:[{urlPattern:'*/models/*/*.glb*',requestStage:'Request'}]});
  try{
   await send('Page.navigate',{url:base});
   for(let i=0;i<100&&!paused.some(p=>p.request.url.includes('/d20.glb'));i++)await delay(100);
   const first=paused.find(p=>p.request.url.includes('/d20.glb'));
   assert.ok(first,'real D20 request intercepted');
   assert.equal(await evaluate('!!document.querySelector(".constructor-scroll") && getComputedStyle(document.querySelector(".constructor-scroll")).scrollSnapType==="y mandatory" && getComputedStyle(document.documentElement).scrollSnapType==="none"'),true,'constructor stages use a native local scroll container, not document scroll');
   const states=()=>evaluate('[...document.querySelectorAll(".scene .die")].filter(d=>!d.hidden).map(d=>({label:d.dataset.die,state:d.dataset.loadState,loader:!!d.querySelector(".dice-loader"),animation:getComputedStyle(d.querySelector(".dice-loader svg")||d).animationName,img:getComputedStyle(d.querySelector("img")).visibility}))');
   const initial=await states();
   assert.ok(initial.length===7&&initial.every(d=>d.state==='loading'&&d.loader&&d.animation!=='none'&&d.img==='hidden'),JSON.stringify(initial));
   assert.equal(await evaluate('document.querySelector(".die[data-variant=pyramid]").hidden'),true);
   await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
   assert.ok((await states()).every(d=>d.animation==='none'));
   await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'no-preference'}]});
   await send('Fetch.continueRequest',{requestId:first.requestId});
   await until('document.querySelector(".die[data-die=D20]").dataset.loadState==="ready"');
   assert.ok((await states()).some(d=>d.state==='loading'),'other models still loading');
   for(let i=0;i<100&&!paused.some(p=>p.request.url.includes('/d8.glb'));i++)await delay(100);
   const fail=paused.find(p=>p.request.url.includes('/d8.glb'));
   assert.ok(fail,'D8 request intercepted');
   await send('Network.setBlockedURLs',{urls:['*/models/*d8*.glb*']});
   await send('Fetch.failRequest',{requestId:fail.requestId,errorReason:'Failed'});
   for(const p of paused)if(p!==first&&p!==fail)await send('Fetch.continueRequest',{requestId:p.requestId});
   await send('Fetch.disable');
   await until('document.querySelector(".constructor-scene")?.dataset.modelsLoaded==="7"');
   await until('document.querySelector(".die[data-die=D8]").dataset.loadState==="fallback" && document.querySelector(".die[data-die=D8] img").naturalWidth>0');
   assert.equal(await evaluate('document.querySelector(".scene").getAttribute("aria-busy")'),'false');
   assert.equal(await evaluate('document.querySelectorAll(".scene canvas").length'),1);
   console.log('PASS per-die loading, reduced motion, progressive reveal and partial fallback');
  }finally{
   await send('Fetch.disable');
   socket.removeEventListener('message',onPaused);
   await send('Network.setBlockedURLs',{urls:[]});
   await send('Network.setCacheDisabled',{cacheDisabled:false});
  }
  await send('Page.navigate',{url:base});
  await until('document.querySelector(".constructor-scene")?.dataset.modelsLoaded==="8"');
  await until('document.visibilityState==="visible"&&document.hasFocus()');
  const box=()=>evaluate('(()=>{const r=document.querySelector(".scene canvas").getBoundingClientRect();return [r.x,r.y,r.width,r.height]})()');
  const stops=()=>evaluate('[...document.querySelectorAll(".scroll-stop")].map(e=>e.getBoundingClientRect().top-document.querySelector(".constructor-scroll").getBoundingClientRect().top+document.querySelector(".constructor-scroll").scrollTop)');
  const stage=(name,selector)=>until('document.querySelector(".constructor-scene")?.constructorDiagnostics.scrollState.stage==="'+name+'"&&!document.querySelector(".constructor-scene")?.constructorDiagnostics.sceneMoving&&!document.querySelector("'+selector+'").closest("[inert]")');
  const wheel=async(selector,dx,dy,modifiers=0)=>{
   await delay(650);
   await send('Page.bringToFront');
   const p=await evaluate('(()=>{const r=document.querySelector('+JSON.stringify(selector)+').getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()');
   await send('Input.dispatchMouseEvent',{type:'mouseMoved',...p});
   await delay(120);
   const count=await evaluate('window.inputTrace.length');
   for(let attempt=0;attempt<3;attempt++){
    await send('Input.dispatchMouseEvent',{type:'mouseWheel',...p,deltaX:dx,deltaY:dy,modifiers});
    for(let i=0;i<15;i++){
     if(await evaluate('window.inputTrace.length>'+count))return;
     await delay(100);
    }
    console.log('CDP wheel not delivered; retry '+selector+' attempt '+(attempt+1));
   }
   assert.fail('CDP wheel did not reach page: '+selector);
  };
  await delay(400);
  await evaluate('window.inputTrace=[];window.addEventListener("wheel",e=>window.inputTrace.push({target:e.target.className,dx:e.deltaX,dy:e.deltaY,shift:e.shiftKey,x:e.clientX,y:e.clientY}),true)');

  const navColors=()=>evaluate('[...document.querySelectorAll(".desktop-steps button")].map(b=>getComputedStyle(b).color)');
  const assertNavColors=async()=>{
   await until('document.querySelectorAll(".desktop-steps [aria-current=step]").length===1');
   const active=await evaluate('Number(document.querySelector(".desktop-steps [aria-current=step]").dataset.stageTarget)');
   assert.deepEqual(await navColors(),Array.from({length:5},(_,i)=>i===active?'rgb(255, 255, 255)':'rgb(163, 163, 163)'));
  };
  await send('Input.dispatchMouseEvent',{type:'mouseMoved',x:1270,y:0});
  await assertNavColors();
  const navPoint=await evaluate('(()=>{const r=document.querySelector(".desktop-steps button:not([aria-current])").getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()');
  await send('Input.dispatchMouseEvent',{type:'mouseMoved',...navPoint});
  await until('document.querySelector(".desktop-steps button:hover")&&getComputedStyle(document.querySelector(".desktop-steps button:hover")).color==="rgb(221, 221, 221)"');
  await send('Input.dispatchMouseEvent',{type:'mouseMoved',x:1270,y:0});
  await until('getComputedStyle(document.querySelector(".desktop-steps button:not([aria-current])")).color==="rgb(163, 163, 163)"');
  assert.equal(await evaluate('getComputedStyle(document.querySelector(".desktop-steps button")).transitionDuration'),'0.16s');
  await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
  assert.equal(await evaluate('getComputedStyle(document.querySelector(".desktop-steps button")).transitionDuration'),'0s');
  await evaluate('document.querySelectorAll(".desktop-steps button")[1].click()');
  await stage('shape','.shape-options');
  await assertNavColors();
  await evaluate('document.querySelectorAll(".desktop-steps button")[0].click()');
  await stage('color','.colors');
  await assertNavColors();
  await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'no-preference'}]});
  console.log('PASS desktop navigation active, inactive, hover, stage change and reduced motion');

  // Load both scripts and an oblique instance of the same bundled variable face.
  assert.ok(await evaluate('getComputedStyle(document.body).fontFamily.startsWith("Geologica")'));
  const fontStatus=await send('Runtime.evaluate',{expression:`(async()=>{const text='Abraxas \\u0426\\u0432\\u0435\\u0442 \\u043a\\u043e\\u0440\\u043f\\u0443\\u0441\\u0430';const result=[];for(const spec of ['100 20px Geologica','400 20px Geologica','700 20px Geologica','900 20px Geologica','oblique 12deg 600 20px Geologica']){const faces=await document.fonts.load(spec,text);result.push(faces.length>0&&faces.every(f=>f.status==='loaded'))}return {result,local:performance.getEntriesByType('resource').some(e=>new URL(e.name).origin===location.origin&&new URL(e.name).pathname.includes('/_next/static/media/geologica-variable.')&&new URL(e.name).pathname.endsWith('.ttf'))}})()`,awaitPromise:true,returnByValue:true});
  assert.deepEqual(evaluationValue(fontStatus),{result:[true,true,true,true,true],local:true});
  console.log('PASS self-hosted Geologica Latin/Cyrillic weight and slant');

  const initial=await box();
  const regions=()=>evaluate('[".question",".scene-viewport",".picker-viewport"].map(s=>{const el=document.querySelector(s);if(!el)return null;const r=el.getBoundingClientRect();return [r.x,r.y,r.width,r.height]})');
  const atmosphere=()=>evaluate('getComputedStyle(document.querySelector(".screen")).getPropertyValue("--atmosphere-color").trim()');
  const cssMotionDurations=()=>evaluate(`[
    getComputedStyle(document.querySelector('.screen')).transitionDuration,
    getComputedStyle(document.querySelector('.shape-pagination button'), '::before').transitionDuration
  ]`);
  assert.deepEqual(await cssMotionDurations(), ['0.86s', '0.18s, 0.18s']);
  const assertAtmosphere=async(vertical=false)=>{
   const a=await evaluate('(()=>{const css=s=>getComputedStyle(document.querySelector(s)),q=css(".question"),screen=css(".screen");return {gradient:screen.backgroundImage,fill:q.backgroundColor,radius:parseFloat(q.borderTopLeftRadius),border:q.borderTopWidth,menu:[".topbar",".desktop-steps",".picker-viewport"].every(s=>css(s).backgroundColor==="rgba(0, 0, 0, 0)"),panels:[...document.querySelectorAll(".color-panel")].every(e=>getComputedStyle(e).backgroundColor==="rgba(0, 0, 0, 0)")} })()');
   assert.ok((vertical?(a.gradient.startsWith("linear-gradient(rgb(")||a.gradient.startsWith("linear-gradient(to bottom,")||a.gradient.startsWith("linear-gradient(180deg,")):a.gradient.startsWith("linear-gradient(to right,"))&&a.fill==="rgba(0, 0, 0, 0)"&&a.radius===0&&a.border==="0px"&&a.menu&&a.panels,JSON.stringify(a));
  };
  await assertAtmosphere();
  const assertPickerEdges=async()=>{
   const p=await evaluate(`(()=>{const screen=document.querySelector(".screen").getBoundingClientRect(),picker=document.querySelector(".picker-viewport").getBoundingClientRect(),tracks=[...document.querySelectorAll(".picker-track")].filter(e=>!e.closest("[inert]")).map(e=>{const r=e.getBoundingClientRect();return {top:r.top,bottom:r.bottom}});return {screenTop:screen.top,headerBottom:document.querySelector(".topbar").getBoundingClientRect().bottom,screenBottom:screen.bottom,pickerTop:picker.top,pickerBottom:picker.bottom,tracks}})()`);
   const top=Math.max(p.screenTop,p.headerBottom);
   assert.ok(Math.abs(p.pickerTop-top)<2&&Math.abs(p.pickerBottom-p.screenBottom)<2&&p.tracks.length>0&&p.tracks.every(t=>Math.abs(t.top-top)<2&&Math.abs(t.bottom-p.screenBottom)<2),JSON.stringify(p));
  };
  await assertPickerEdges();
  const assertPickerPaint=async()=>{
   const p=await evaluate(`(()=>{const t=document.querySelector(".picker-track:not([inert])");const root=[...document.querySelectorAll(".picker-track")].find(e=>!e.closest("[inert]"));const r=root.getBoundingClientRect();const bad=[...root.querySelectorAll(".picker-face")].flatMap(e=>{const b=e.getBoundingClientRect(),ring=e.closest(".color-token[data-selected=true]")?3.5*Number(getComputedStyle(e).scale):0;return b.top<r.bottom&&b.bottom>r.top&&(b.left-ring<r.left-.5||b.right+ring>r.right+.5)?[{left:b.left-ring,right:b.right+ring,rootLeft:r.left,rootRight:r.right}]:[]});return bad})()`);
   assert.deepEqual(p,[],'visible desktop faces including selection ring fit the scrolling width');
  };
  await assertPickerPaint();
  const assertPickerText=async()=>{
   const p=await evaluate(`(()=>{const root=[...document.querySelectorAll(".picker-track")].find(e=>!e.closest("[inert]"));const r=root.getBoundingClientRect();const bad=[];for(const e of root.querySelectorAll(".picker-label")){const b=e.getBoundingClientRect(),face=e.closest(".picker-item").querySelector(".picker-face").getBoundingClientRect(),node=e.firstChild; if(!node||node.nodeType!==3)continue;const range=document.createRange();range.selectNodeContents(e);const rects=[...range.getClientRects()];if(rects.some(x=>x.left<r.left-.5||x.right>r.right+.5)||(root.dataset.layout==="grid"?face.bottom>b.top+.5:face.right>b.left+.5))bad.push({name:e.textContent,reason:"clipping or overlap"});for(const match of node.textContent.matchAll(/\S+/g)){range.setStart(node,match.index);range.setEnd(node,match.index+match[0].length);if(range.getClientRects().length>1)bad.push({name:e.textContent,word:match[0],reason:"split word"})}if(rects.length>(root.dataset.layout==="grid"?3:2))bad.push({name:e.textContent,lines:rects.length})}return bad.slice(0,8)})()`);
   assert.deepEqual(p,[],'desktop labels fit with intact words in at most two lines');
  };
  await assertPickerText();



  const redAtmosphere=await atmosphere();
  assert.ok(redAtmosphere&&redAtmosphere!=="transparent",'initial red atmosphere');
  const atmosphericPalette=await evaluate(`(()=>{const screen=document.querySelector(".screen"),temp=document.createElement("div");temp.className="screen constructor-atmosphere";temp.style.cssText="visibility:hidden;transition:none";screen.parentElement.append(temp);const ids=[...new Set([...document.querySelectorAll(".colors [data-color]")].map(e=>e.dataset.color))];const root=document.documentElement,previous=root.dataset.setColor;try{return ids.map(id=>{root.dataset.setColor=id;return getComputedStyle(temp).getPropertyValue("--atmosphere-color").trim()})}finally{root.dataset.setColor=previous;temp.remove()}})()`);
  assert.equal(atmosphericPalette.length,7);
  assert.equal(new Set(atmosphericPalette).size,7,'each body pigment has a distinct dark atmosphere');
  assert.ok(atmosphericPalette.every(c=>c.startsWith("rgb(")&&Math.max(...c.match(/\d+/g).map(Number))<=100),'atmospheres stay dark');

  assert.deepEqual(await evaluate('document.querySelector(".constructor-scene")?.constructorDiagnostics.palette.map(c=>c[0]).sort()'),['amber','black','blue','brown','clear','green','purple','red','red-green','red-green-dark','red-white','warm-red','water-blue','water-turquoise','yellow','yellow-green']);
  await evaluate('document.querySelector(".constructor-scene")?.constructorDiagnostics.selectColor(document.querySelector(".constructor-scene")?.constructorDiagnostics.palette.find(c=>c[0]==="clear"))');
  await until('document.querySelector(".constructor-scene")?.dataset.paintShell==="#c8ced2"');
  assert.ok(await evaluate('document.querySelector(".constructor-scene")?.constructorDiagnostics.dice.every(d=>d.cast?.bodyOpacity===0)'));
  await evaluate('document.querySelector(".constructor-scene")?.constructorDiagnostics.selectColor(document.querySelector(".constructor-scene")?.constructorDiagnostics.palette.find(c=>c[0]==="red"))');
  await until('document.querySelector(".constructor-scene")?.dataset.paintShell==="#A62D35"');
  assert.ok(await evaluate('document.querySelector(".constructor-scene")?.constructorDiagnostics.dice.every(d=>d.cast?.bodyOpacity===0)'));
  const initialRegions=await regions();
  const wideComposition=()=>evaluate('(()=>{const rect=s=>document.querySelector(s).getBoundingClientRect(),screen=rect(".screen"),q=rect(".question"),v=rect(".scene-viewport"),p=rect(".picker-viewport"),c=rect(".scene");return {wide:screen.width>=document.documentElement.clientWidth-1,left:p.right<=v.left+1,right:v.x>screen.x+screen.width/3,aligned:Math.abs(q.x+q.width/2-v.x-v.width/2)<2,above:q.bottom<=v.top+1,fit:c.width<=Math.min(v.width,v.height)+1,scene:c.width,overflow:document.documentElement.scrollWidth>innerWidth,count:document.querySelectorAll(".scene canvas").length}})()');
  const assertWideComposition=async()=>{const p=await wideComposition();assert.ok(p.wide&&p.left&&p.right&&p.aligned&&p.above&&p.fit&&!p.overflow&&p.count===1,JSON.stringify(p));return p};
  const referenceComposition=()=>evaluate('(()=>{const r=s=>document.querySelector(s).getBoundingClientRect(),q=r(".question"),v=r(".scene-viewport"),p=r(".picker-viewport"),n=r(".desktop-steps"),header=r(".topbar");return {center:(q.x+q.width/2)/innerWidth,questionWidth:q.width/innerWidth,questionHeight:q.height,questionTop:q.top,questionRight:q.right,questionFont:parseFloat(getComputedStyle(document.querySelector(".question")).fontSize),pickerWidth:p.width,navWidth:n.width,sceneWidth:v.width,sceneHeight:v.height,cartLeft:r(".topbar .topbar-cart").left,headerTop:header.top}})()');
  const assertReferenceComposition=async()=>{const p=await referenceComposition();assert.ok(p.navWidth>=144&&p.pickerWidth>=320&&p.sceneWidth>=384&&p.sceneHeight>=320,JSON.stringify(p));return p};
  assert.ok((await assertWideComposition()).scene>390,'desktop canvas container uses available space');
  await assertReferenceComposition();

  const swatchGeometry=()=>evaluate('[".colors",".ink-options"].map(s=>{const t=document.querySelector(s),i=t.querySelector("[role=option][data-selected=true]"),f=i.querySelector(".picker-face"),p=t.closest(".color-panel"),style=(e,keys)=>keys.map(k=>getComputedStyle(e)[k]);return {track:style(t,["width","gap","paddingTop","paddingBottom","paddingLeft","paddingRight"]),panel:style(p,["paddingTop","paddingBottom","marginLeft","marginRight"]),item:style(i,["width","height","gap"]),face:style(f,["width","height","borderRadius","boxShadow"]),children:[...i.children].filter(e=>getComputedStyle(e).display!=="none").length,accessible:[...t.querySelectorAll("[role=option]")].every(e=>!!e.getAttribute("aria-label"))}})');
  const assertSharedSwatches=async()=>{const [body,ink]=await swatchGeometry();assert.deepEqual(ink,body,'Color and Ink share swatch geometry');assert.equal(body.children,await evaluate('document.querySelector(".colors").getAttribute("aria-orientation")==="vertical"')?2:1,'desktop names, no mobile swatch labels');assert.equal(body.accessible,true)};
  await assertSharedSwatches();
  const assertDirectionalBlur=async()=>{
   assert.ok(await evaluate(`(()=>{const rounds=[...document.querySelectorAll(".color-token .picker-face,.filler-options[data-layout=carousel] .picker-face")],others=[...document.querySelectorAll(".shape-option .picker-face,.font-option .picker-face,.filler-options[data-layout=grid] .picker-face,.picker-label")];return rounds.length>0&&rounds.every(e=>getComputedStyle(e).filter.includes("#picker-left-blur"))&&others.every(e=>getComputedStyle(e).filter==="none")})()`),'only circular samples use progressive left blur');
  };
  await assertDirectionalBlur();

  assert.ok(await evaluate('[".colors",".ink-options"].every(s=>{const t=document.querySelector(s),a=t.querySelector("[data-selected=true] .picker-face"),b=t.querySelector("[data-selected=false] .picker-face");return a&&b&&getComputedStyle(a).boxShadow!==getComputedStyle(b).boxShadow&&getComputedStyle(a).boxShadow.includes("3.5px")&&getComputedStyle(b).boxShadow.includes("inset")})'),'only selected color swatches have the accent ring');
  assert.ok(await evaluate('document.querySelector(".grab-hit:not([hidden])")!==null'),'front die has a dedicated touch target');
  assert.equal(await evaluate('document.querySelectorAll(".palette-pagination,.filler-pagination,.filler-current").length'),0,'no unrelated pagination or duplicate filler caption');
  assert.ok(await evaluate('document.querySelector(".shape-pagination")?.hidden===true'),'shape pagination only appears on Shape');
  const assertFontClear=async()=>assert.ok(await evaluate(`(()=>{const panel=document.querySelector(".font-panel");return ["::before","::after"].every(p=>{const css=getComputedStyle(panel,p);return css.display==="none"||css.content==="none"||css.content==="normal"})&&[...document.querySelectorAll(".font-sample,.font-inspect img,.scene canvas")].every(e=>getComputedStyle(e).filter==="none")})()`),'font panel, glyphs and canvas remain unframed');
  await assertFontClear();

  assert.ok(await evaluate('(()=>{const q=document.querySelector(".question").getBoundingClientRect(),s=document.querySelector(".scene").getBoundingClientRect(),p=document.querySelector(".price"),h=document.querySelector(".scroll-hint");return q.bottom<=s.top+1&&!p&&!h})()'),'question above dice, price and hint absent');
  const selectors=['.colors','.shape-options','.font-options','.ink-options'];
  assert.ok(await evaluate('Array.from(document.querySelectorAll(".picker-track:not(.filler-options)")).every(t=>getComputedStyle(t).scrollSnapType==="y mandatory"&&t.getAttribute("aria-orientation")==="vertical")'),'four desktop carousels are vertical; filler is a grid');

  function inspectPicker(selector){
   const e=document.querySelector(selector);
   if(!e)return null;
   const items=[...e.querySelectorAll('.picker-item')],vertical=e.getAttribute('aria-orientation')==='vertical',x=vertical?e.scrollTop+e.clientHeight/2:e.scrollLeft+e.clientWidth/2;
   const midpoint=b=>vertical?b.offsetTop+b.offsetHeight/2:b.offsetLeft+b.offsetWidth/2;
   const nearest=items.reduce((a,b)=>Math.abs(midpoint(a)-x)<=Math.abs(midpoint(b)-x)?a:b);
   const adjacent=items[items.indexOf(nearest)+1]||items[items.indexOf(nearest)-1];
   const scale=b=>parseFloat(getComputedStyle(b.firstElementChild).scale)||1;
   return {id:nearest.id||e.getAttribute('aria-activedescendant'),center:Math.abs(midpoint(nearest)-x),scale:scale(nearest),side:scale(adjacent),
    loop:e.dataset.looping,snap:getComputedStyle(e).scrollSnapType,copies:e.querySelectorAll('[data-copy]').length,selected:e.querySelectorAll('[data-copy="1"] [aria-selected=true]').length,
    active:e.getAttribute('aria-activedescendant'),width:e.clientWidth};
  }
  const pickerExpression=selector=>'('+inspectPicker.toString()+')('+JSON.stringify(selector)+')';
  const inspect=selector=>evaluate(pickerExpression(selector));
  const centered=async(selector,id)=>{
   const expression=pickerExpression(selector);
   await until('(()=>{const p='+expression+';return p.active==='+JSON.stringify(id)+'&&p.center<2&&p.scale>1.1&&p.scale>p.side+.05})()');
   const p=await inspect(selector);assert.equal(p.selected,1);assert.ok(p.scale>1.1,JSON.stringify(p));
  };
  // The four carousels share looping geometry; the desktop filler grid is unique.
  for(const selector of selectors){
   const p=await inspect(selector);
   assert.ok(p,selector+' exists');
   assert.equal(p.loop,'true',selector+' loops');
   assert.equal(p.snap,'y mandatory');
   assert.equal(p.copies,selector==='.shape-options'?1:3);
   assert.equal(p.selected,1);
  }
  await centered('.colors','color-red');
  assert.ok(Math.abs((await inspect('.colors')).width-(await evaluate('document.querySelector(".picker-viewport").clientWidth')))<2,'desktop picker uses the complete allotted width');
  assert.ok(await evaluate('getComputedStyle(document.querySelector(".colors .picker-face")).animationName==="none"'),'only GSAP owns picker scaling');
  const colorDrag=await evaluate('(()=>{const t=document.querySelector(".colors"),r=t.getBoundingClientRect(),b=t.querySelector("[role=option][data-selected=true]");return {x:r.x+r.width*.5,y:r.y+r.height*.66,dy:(b.offsetHeight+parseFloat(getComputedStyle(t).gap))/2}})()');
  const {dy,...colorPointDrag}=colorDrag;
  const beforeDragY=await evaluate('document.querySelector(".constructor-scroll").scrollTop');
  await send('Input.dispatchMouseEvent',{type:'mousePressed',...colorPointDrag,button:'left',buttons:1});
  await send('Input.dispatchMouseEvent',{type:'mouseMoved',x:colorDrag.x,y:colorDrag.y-dy,button:'left',buttons:1});
  await until(`(()=>{const r=document.querySelector(".colors"),a=r.querySelector('[data-copy="1"] [data-color="red"] .picker-face'),b=r.querySelector('[data-copy="1"] [data-color="blue"] .picker-face'),x=Number(getComputedStyle(a).scale),y=Number(getComputedStyle(b).scale);return x>1.0&&x<1.17&&Math.abs(x-y)<.03})()`);
  await send('Input.dispatchMouseEvent',{type:'mouseMoved',...colorPointDrag,button:'left',buttons:1});
  await send('Input.dispatchMouseEvent',{type:'mouseReleased',...colorPointDrag,button:'left',buttons:0,clickCount:1});
  await centered('.colors','color-red');
  assert.equal(await evaluate('document.querySelector(".constructor-scroll").scrollTop'),beforeDragY,'desktop drag does not change stage');
  for(const copy of [0,2]){
   await evaluate(`(()=>{const r=document.querySelector(".colors"),b=r.querySelector('[data-copy="${copy}"] [data-color="red"]');r.scrollTo({top:b.offsetTop+b.offsetHeight/2-r.clientHeight/2,behavior:"instant"})})()`);
   await until(`(()=>{const r=document.querySelector(".colors"),b=r.querySelector('[data-copy="1"] [data-color="red"]');return Math.abs(b.offsetTop+b.offsetHeight/2-r.clientHeight/2-r.scrollTop)<2})()`);
  }
  await centered('.colors','color-red');
  const discGeometry=await evaluate(`(()=>{const t=document.querySelector(".colors"),b=t.querySelector('[data-copy="1"] [data-selected=true]'),n=b.nextElementSibling||b.previousElementSibling,f=b.querySelector(".picker-face").getBoundingClientRect(),l=b.querySelector(".picker-label").getBoundingClientRect();return {width:f.width,label:l.left,faceLeft:f.left,centerError:Math.abs(f.y+f.height/2-t.getBoundingClientRect().y-t.clientHeight/2),neighborArc:parseFloat(getComputedStyle(n).translate),selectedArc:parseFloat(getComputedStyle(b).translate)}})()`);
  assert.ok(discGeometry.width>90&&discGeometry.label>discGeometry.faceLeft+discGeometry.width*.7&&discGeometry.centerError<2&&discGeometry.neighborArc>discGeometry.selectedArc,JSON.stringify(discGeometry));
  console.log('PASS picker GSAP center focus during drag and both loop seams');
  assert.equal(await evaluate('document.querySelector(".trajectory-controls").hidden'),true);
  assert.equal(await evaluate('document.querySelector(".constructor-scene")?.dataset.activeTrajectory'),'ribbon');
  assert.equal(await evaluate('document.querySelector(".filler-options").dataset.layout'),'grid');
  assert.equal(await evaluate('document.querySelectorAll(".filler-options .picker-item").length'),2);
  assert.equal(await evaluate('getComputedStyle(document.querySelector(".filler-options")).scrollSnapType'),'none');
  assert.equal(await evaluate('document.querySelectorAll(".filler-layout-controls").length'),0);

  // Tap an unobscured moving die, not the current foreground. Verify the
  // actual rendered pose stops and then resumes, rather than a UI-only flag.
  const colorPoint=await until('(()=>{const dice=document.querySelector(".constructor-scene")?.constructorDiagnostics.dice.filter(d=>d.object?.visible);const r=document.querySelector(".scene canvas").getBoundingClientRect();const target=dice.filter(d=>d.shape!=="d20"&&d.lastPose.screenRadius>.035&&dice.every(other=>other===d||other.lastPose.z<=d.lastPose.z||Math.hypot(other.lastPose.screenX-d.lastPose.screenX,other.lastPose.screenY-d.lastPose.screenY)>other.lastPose.screenRadius+.015)).sort((a,b)=>b.lastPose.screenRadius-a.lastPose.screenRadius)[0];if(!target)return null;const p=target.lastPose;return {shape:target.shape,x:r.x+r.width*(.5+p.screenX/1.12),y:r.y+r.height*(.5+p.screenY/1.12)}})()');
  const {shape:colorDie,...colorXY}=colorPoint;
  await send('Input.dispatchMouseEvent',{type:'mousePressed',...colorXY,button:'left',buttons:1,clickCount:1});
  await send('Input.dispatchMouseEvent',{type:'mouseReleased',...colorXY,button:'left',buttons:0,clickCount:1});
  await until('document.querySelector(".screen").dataset.colorFocusDie==='+JSON.stringify(colorDie));
  const poseOf=shape=>'document.querySelector(".constructor-scene")?.constructorDiagnostics.dice.find(d=>d.shape==='+JSON.stringify(shape)+'&&d.object.visible).lastPose';
  const atFront=shape=>'(()=>{const p='+poseOf(shape)+';return Math.hypot(p.screenX,p.screenY)<1e-7&&p.screenRadius>.30})()';
  const groupPoses='JSON.stringify(document.querySelector(".constructor-scene")?.constructorDiagnostics.dice.filter(d=>d.object.visible).map(d=>[d.lastPose.x,d.lastPose.y,d.lastPose.z]))';
  await until(atFront(colorDie));
  const heldColor=await evaluate(groupPoses);
  await delay(450);
  assert.equal(await evaluate(groupPoses),heldColor);
  await until(groupPoses+'!=='+JSON.stringify(heldColor));
  console.log('PASS Color clicked die holds in front and orbit resumes');
  const groupHit=()=>until('(()=>{const r=document.querySelector(".scene canvas").getBoundingClientRect();for(const d of document.querySelector(".constructor-scene")?.constructorDiagnostics.dice.filter(d=>d.object.visible).sort((a,b)=>b.lastPose.screenRadius-a.lastPose.screenRadius)){const p=d.lastPose,x=r.x+r.width*(.5+p.screenX/1.12),y=r.y+r.height*(.5+p.screenY/1.12);if((matchMedia("(prefers-reduced-motion: reduce)").matches||Math.hypot(p.screenX,p.screenY)<.06)&&document.querySelector(".scene").contains(document.elementFromPoint(x,y))&&document.querySelector(".constructor-scene")?.constructorDiagnostics.pickRenderedDie(x,y)===document.querySelector(".constructor-scene")?.constructorDiagnostics.dice.indexOf(d))return {x,y}}return null})()');
  // Grab uses the same scene without opening the persistent information view.
  async function grabPoint(){
   return until('(()=>{const e=document.querySelector(".grab-hit:not([hidden])");if(!e)return null;const r=e.getBoundingClientRect(),i=Number(e.dataset.index);return document.querySelector(".constructor-scene")?.constructorDiagnostics.pickRenderedDie(r.x+r.width/2,r.y+r.height/2)===i?{x:r.x+r.width/2,y:r.y+r.height/2,i}:null})()');
  }
  async function testGrab(touchInput=false){
   const {i,...xy}=await grabPoint();
   const config=await evaluate('JSON.stringify(document.querySelector(".constructor-scene")?.constructorDiagnostics.configuration)'),y=await evaluate('document.querySelector(".constructor-scroll").scrollTop');
   const direction=await evaluate('document.querySelector(".constructor-scene")?.constructorDiagnostics.groupDirection');
   // The orbit is intentionally live during the hold threshold. Compare to
   // the rendered pose when Grab is accepted, not to a moving pre-touch pose.
   const grabPose='(()=>{const p=document.querySelector(".constructor-scene").constructorDiagnostics.dice['+i+'].lastPose;return {radius:p.screenRadius,room:.5-Math.max(Math.abs(p.screenX),Math.abs(p.screenY))-p.screenRadius}})()';
   const beforeHold=await evaluate(grabPose);
   const reduced=await evaluate('matchMedia("(prefers-reduced-motion: reduce)").matches');
   if(!reduced)await evaluate('window.grabTestObserver?.disconnect();window.grabTestPose=null;window.grabTestObserver=new MutationObserver(()=>{if(document.querySelector(".screen").dataset.grab==="true"){window.grabTestPose='+grabPose+';window.grabTestObserver.disconnect()}});window.grabTestObserver.observe(document.querySelector(".screen"),{attributes:true,attributeFilter:["data-grab"]});true');
   const visible=await evaluate('document.querySelector(".constructor-scene")?.constructorDiagnostics.dice.map(d=>d.object.visible)');
   const q='JSON.stringify(document.querySelector(".constructor-scene")?.constructorDiagnostics.dice['+i+'].object.quaternion.toArray())';
   if(touchInput)await send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[xy]});
   else await send('Input.dispatchMouseEvent',{type:'mousePressed',...xy,button:'left',buttons:1,clickCount:1});
   await until('document.querySelector(".screen").dataset.grab==="true"');
   await until('document.querySelector(".constructor-scene")?.constructorDiagnostics.dice.some(d=>d.object.visible&&d.inspectDim<.281)');
   assert.equal(await evaluate('document.querySelector(".constructor-scene")?.constructorDiagnostics.inspectPhase'),'group');
   assert.equal(await evaluate('document.querySelector(".inspect-heading").hidden'),true);
   assert.equal(await evaluate('document.querySelector(".inspect-info").hidden'),true);
   const accepted=reduced?beforeHold:await evaluate('window.grabTestPose');
   const held=await evaluate(grabPose);
   assert.ok(accepted&&held.radius>=accepted.radius-.002,JSON.stringify({accepted,held}));
   if(accepted.room>.02)assert.ok(held.radius>accepted.radius,JSON.stringify({accepted,held}));
   assert.deepEqual(await evaluate('document.querySelector(".constructor-scene")?.constructorDiagnostics.dice.map(d=>d.object.visible)'),visible);
   await delay(120);
   const before=await evaluate(q);
   const next={x:xy.x+24,y:xy.y+15};
   if(touchInput)await send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[next]});
   else await send('Input.dispatchMouseEvent',{type:'mouseMoved',...next,button:'left',buttons:1});
   await until(q+'!=='+JSON.stringify(before));
   const manual=await evaluate(q);await delay(120);assert.equal(await evaluate(q),manual,'held quaternion stays under manual control');
   if(touchInput)await send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
   else await send('Input.dispatchMouseEvent',{type:'mouseReleased',...next,button:'left',buttons:0,clickCount:1});
   await until('document.querySelector(".screen").dataset.grab!=="true"&&document.querySelector(".constructor-scene")?.constructorDiagnostics.dice.every(d=>d.inspectDim===1)');
   assert.equal(await evaluate('JSON.stringify(document.querySelector(".constructor-scene")?.constructorDiagnostics.configuration)'),config);
   assert.equal(await evaluate('document.querySelector(".constructor-scroll").scrollTop'),y);
   assert.equal(await evaluate('document.querySelector(".constructor-scene")?.constructorDiagnostics.groupDirection'),direction);
  }
  await testGrab(false);
  console.log('PASS animated Grab: continuous return and no Inspect panel');
  async function doubleInspect(){
   const click=async(xy,count=1)=>{
    await send('Input.dispatchMouseEvent',{type:'mousePressed',...xy,button:'left',buttons:1,clickCount:count});
    await send('Input.dispatchMouseEvent',{type:'mouseReleased',...xy,button:'left',buttons:0,clickCount:count});
   };
   await delay(350);
   await click(await groupHit());
   const xy=await until('(()=>{const d=document.querySelector(".constructor-scene").constructorDiagnostics;const r=document.querySelector(".scene canvas").getBoundingClientRect();const x=r.x+r.width/2,y=r.y+r.height/2;const i=d.pickRenderedDie(x,y);return Math.abs(d.groupVelocity)<1e-10&&i!=null&&Math.hypot(d.dice[i].lastPose.screenX,d.dice[i].lastPose.screenY)<.001?{x,y}:null})()');
   // The prior single tap and the following double click are distinct gestures.
   await delay(350);
   await evaluate('window.inputTrace=[];window.inspectTraceAbort?.abort();window.inspectTraceAbort=new AbortController();for(const type of ["pointerdown","pointerup","pointercancel","lostpointercapture","pointerleave","dblclick"])document.addEventListener(type,e=>{const diag=document.querySelector(".constructor-scene").constructorDiagnostics;window.inputTrace.push({type:e.type,eventTime:e.timeStamp,now:performance.now(),primary:e.isPrimary,target:e.target.className,x:e.clientX,y:e.clientY,phase:diag.inspectPhase,grab:document.querySelector(".screen").dataset.grab,focus:document.querySelector(".screen").dataset.colorFocusDie})},{capture:true,signal:window.inspectTraceAbort.signal})');
   const timestamp=Date.now()/1000;
   for(const [offset,type,count] of [[0,'mousePressed',1],[.025,'mouseReleased',1],[.12,'mousePressed',2],[.145,'mouseReleased',2]]){
    await send('Input.dispatchMouseEvent',{type,...xy,button:'left',buttons:type==='mousePressed'?1:0,clickCount:count,timestamp:timestamp+offset});
   }
   try{await until('document.querySelector(".constructor-scene")?.constructorDiagnostics.inspectPhase==="inspect"')}
   finally{await evaluate('window.inspectTraceAbort.abort()')}
  }
  const heroExpression='document.querySelector(".constructor-scene")?.constructorDiagnostics.dice[document.querySelector(".constructor-scene")?.constructorDiagnostics.inspectIndex===0&&document.querySelector(".constructor-scene")?.constructorDiagnostics.scrollState.shape==="pyramid"?7:document.querySelector(".constructor-scene")?.constructorDiagnostics.inspectIndex]';
  const inspectConfig=await evaluate('JSON.stringify(document.querySelector(".constructor-scene")?.constructorDiagnostics.configuration)');
  const inspectScroll=await evaluate('document.querySelector(".constructor-scroll").scrollTop');
  await doubleInspect();
  assert.ok(await evaluate('(()=>{const hero='+heroExpression+';return Math.hypot(hero.lastPose.screenX,hero.lastPose.screenY)<.001&&hero.lastPose.screenRadius>.35&&document.querySelector(".constructor-scene")?.constructorDiagnostics.dice.filter(d=>d.object.visible&&d!==hero).every(d=>d.inspectDim<.25)})()'));
  assert.equal(await evaluate('document.querySelector(".colors").closest(".color-panel").inert'),true);
  const inspectLayout=()=>evaluate(`(()=>{const r=s=>document.querySelector(s).getBoundingClientRect(),v=r(".scene-viewport"),scene=r(".scene"),q=r(".question"),info=r(".inspect-info"),desc=r("[data-inspect-description]"),heading=r("[data-inspect-title]");return {center:(scene.x+scene.width/2)/innerWidth,scene:[scene.x,scene.y,scene.width,scene.height],split:v.right<=info.left+1&&v.right<=q.left+1,infoLeft:info.left,infoRight:info.right,infoBottom:info.bottom,descWidth:desc.width,font:parseFloat(getComputedStyle(document.querySelector("[data-inspect-description]")).fontSize),headingWidth:heading.width,descInside:desc.left>=info.left-1&&desc.right<=info.right+1&&desc.bottom<=info.bottom+1,canvasCount:document.querySelectorAll(".scene canvas").length}})()`);
  const desktopInspect=await inspectLayout();
  assert.ok(desktopInspect.center>.36&&desktopInspect.center<.56&&desktopInspect.split&&desktopInspect.font>=16&&desktopInspect.descWidth>=190&&desktopInspect.descInside&&desktopInspect.infoRight<=1281&&desktopInspect.canvasCount===1,JSON.stringify(desktopInspect));
  const background='JSON.stringify(document.querySelector(".constructor-scene")?.constructorDiagnostics.dice.filter(d=>d.object.visible&&d!==('+heroExpression+')).map(d=>[d.lastPose.x,d.lastPose.y,d.lastPose.z,...d.object.quaternion.toArray()]))';
  const frozen=await evaluate(background),q0=await evaluate('JSON.stringify(('+heroExpression+').object.quaternion.toArray())');
  await until('JSON.stringify(('+heroExpression+').object.quaternion.toArray())!=='+JSON.stringify(q0));
  assert.equal(await evaluate(background),frozen,'satellite motion freezes');
  const heroXY=await evaluate('(()=>{const r=document.querySelector(".scene").getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()');
  await send('Input.dispatchMouseEvent',{type:'mousePressed',...heroXY,button:'left',buttons:1,clickCount:1});
  const beforeDrag=await evaluate('JSON.stringify(('+heroExpression+').object.quaternion.toArray())');
  await send('Input.dispatchMouseEvent',{type:'mouseMoved',x:heroXY.x+55,y:heroXY.y+23,button:'left',buttons:1});
  await until('JSON.stringify(('+heroExpression+').object.quaternion.toArray())!=='+JSON.stringify(beforeDrag));
  await send('Input.dispatchMouseEvent',{type:'mouseReleased',x:heroXY.x+55,y:heroXY.y+23,button:'left',buttons:0,clickCount:1});
  const oldInspect=await evaluate('document.querySelector(".constructor-scene")?.constructorDiagnostics.inspectIndex');
  await wheel('[data-inspect-description]',120,0);await until('document.querySelector(".constructor-scene")?.constructorDiagnostics.inspectPhase==="inspect"&&document.querySelector(".constructor-scene")?.constructorDiagnostics.inspectIndex==='+((oldInspect+1)%7));
  const inspectComposition='(()=>{const hero='+heroExpression+';return document.querySelector(".constructor-scene")?.constructorDiagnostics.dice.filter(d=>d.object.visible).map(d=>({shape:d.shape,hero:d===hero,x:d.lastPose.screenX,y:d.lastPose.screenY,z:d.lastPose.z,r:d.lastPose.screenRadius,dim:d.inspectDim}))})()';
  function assertInspectComposition(items){
   const hero=items.find(d=>d.hero);
   assert.ok(hero&&hero.dim===1&&Math.hypot(hero.x,hero.y)<.001,JSON.stringify(items));
   for(const d of items.filter(d=>!d.hero)){
    assert.ok(d.dim<.25&&d.r<hero.r*.35&&Math.hypot(d.x-hero.x,d.y-hero.y)>.25&&d.z<hero.z,JSON.stringify({hero,satellite:d}));
   }
  }
  assertInspectComposition(await evaluate(inspectComposition));
  assert.equal(await evaluate('document.querySelectorAll("[data-inspect-meta],[data-inspect-prev],[data-inspect-next]").length'),0);
  const nextInspect=await evaluate('document.querySelector(".constructor-scene")?.constructorDiagnostics.inspectIndex');
  await evaluate('document.querySelector(".scene").focus()');
  await send('Input.dispatchKeyEvent',{type:'keyDown',key:'ArrowRight',code:'ArrowRight',windowsVirtualKeyCode:39});
  await send('Input.dispatchKeyEvent',{type:'keyUp',key:'ArrowRight',code:'ArrowRight',windowsVirtualKeyCode:39});
  await until('document.querySelector(".constructor-scene")?.constructorDiagnostics.inspectPhase==="inspect"&&document.querySelector(".constructor-scene")?.constructorDiagnostics.inspectIndex==='+((nextInspect+1)%7));
  assertInspectComposition(await evaluate(inspectComposition));
  console.log('PASS inspected die transfers center, brightness and size; previous hero returns to background');
  await evaluate('document.querySelector("[data-inspect-close]").click()');
  await until('document.querySelector(".constructor-scene")?.constructorDiagnostics.inspectPhase==="group"&&!document.querySelector(".color-panel").inert');
  assert.equal(await evaluate('JSON.stringify(document.querySelector(".constructor-scene")?.constructorDiagnostics.configuration)'),inspectConfig);
  assert.equal(await evaluate('document.querySelector(".constructor-scroll").scrollTop'),inspectScroll);
  assert.deepEqual(await regions(),initialRegions,'closing inspect restores constructor regions');
  assert.ok(await evaluate('document.querySelector(".constructor-scene")?.constructorDiagnostics.dice.every(d=>d.inspectDim===1)'));
  console.log('PASS Color double-click inspection, freeze, face review, drag, neighbor, X and config preserved');
  const beforeGroupConfig=await evaluate('JSON.stringify(document.querySelector(".constructor-scene")?.constructorDiagnostics.configuration)');
  await wheel('.scene',-120,0);await until('document.querySelector(".constructor-scene")?.constructorDiagnostics.groupDirection===-1');
  await until('Math.abs(document.querySelector(".constructor-scene")?.constructorDiagnostics.groupVelocity)<1e-10');
  assert.equal(await evaluate('JSON.stringify(document.querySelector(".constructor-scene")?.constructorDiagnostics.configuration)'),beforeGroupConfig);
  await wheel('.scene',120,0);await until('document.querySelector(".constructor-scene")?.constructorDiagnostics.groupDirection===1');
  console.log('PASS Color horizontal wheel changes group direction without changing configuration');

  await until('document.querySelector(".constructor-scene")?.constructorDiagnostics.selected[0]==="red"');
  await wheel('.colors',0,120);await until('document.querySelector(".constructor-scene")?.constructorDiagnostics.selected[0]==="blue"');await centered('.colors','color-blue');
  await until('getComputedStyle(document.querySelector(".screen")).getPropertyValue("--atmosphere-color").trim()!=='+JSON.stringify(redAtmosphere));
  await delay(950);
  const blueAtmosphere=await atmosphere();
  assert.notEqual(blueAtmosphere,redAtmosphere,'body color changes the atmospheric color');
  await assertFontClear();
  await wheel('.scene',0,120);
  const transitionStart=Date.now();
  await until('document.querySelector(".constructor-scene")?.constructorDiagnostics.sceneMoving');
  await stage('shape','.shape-scroll');
  const assertShapeIndicator=async(index)=>{
   const p=await evaluate(`(()=>{const e=document.querySelector(".shape-pagination"),r=e.getBoundingClientRect(),v=document.querySelector(".scene-viewport").getBoundingClientRect(),buttons=[...e.querySelectorAll("button")];return {visible:!e.hidden,inside:r.left>=v.left&&r.right<=v.right&&r.bottom<=v.bottom+.5&&r.top>v.top+v.height*.5,buttons:buttons.length,active:buttons.findIndex(b=>b.getAttribute("aria-pressed")==="true"),target:buttons.every(b=>b.getBoundingClientRect().height>=44)}})()`);
   assert.deepEqual(p,{visible:true,inside:true,buttons:2,active:index,target:true});
  };
  await assertShapeIndicator(0);
  assert.ok(Date.now()-transitionStart>=800,'canvas transition retains independent authored duration');
  const parkedShape='(()=>{const d=document.querySelector(".constructor-scene")?.constructorDiagnostics.dice;return [0,7].every(i=>d[i].object.visible)&&d.slice(1,7).every(x=>{const p=x.lastPose;return !x.object.visible&&p.radius>.025&&(Math.max(Math.abs(p.x),Math.abs(p.y))-p.radius)*3/(3-p.z+p.radius)>.56})})()';
  assert.ok(await evaluate(parkedShape),'only the two alternatives remain visible, six actual models parked outside the camera');
  await testGrab(false);

  await wheel('.shape-options',0,120);await until('document.querySelector(".constructor-scene")?.constructorDiagnostics.scrollState.turn===Math.PI');await centered('.shape-options','shape-pyramid');
  const assertTwoForms=async()=>{
   const p=await evaluate(`(()=>{const t=document.querySelector(".shape-options"),r=t.getBoundingClientRect();return [...t.querySelectorAll(".picker-item")].map(e=>{const range=document.createRange();range.selectNodeContents(e.firstElementChild);const b=range.getBoundingClientRect();return {name:e.dataset.shape,visible:b.left>=r.left-.5&&b.right<=r.right+.5&&b.top>=r.top-.5&&b.bottom<=r.bottom+.5}})})()`);
   assert.deepEqual(p.map(x=>x.name).sort(),['crystal','pyramid'],'exactly two unique form elements');
   assert.ok(p.every(x=>x.visible),JSON.stringify(p));
  };
  await assertTwoForms();
  await assertShapeIndicator(1);
  await evaluate('document.querySelector(".shape-pagination button:first-child").click()');
  await until('document.querySelector(".constructor-scene")?.constructorDiagnostics.scrollState.turn===0');await centered('.shape-options','shape-crystal');await assertShapeIndicator(0);
  await evaluate('document.querySelector(".shape-pagination button:last-child").click()');
  await until('document.querySelector(".constructor-scene")?.constructorDiagnostics.scrollState.turn===Math.PI');await centered('.shape-options','shape-pyramid');await assertShapeIndicator(1);
  for(const [delta,id,turn] of [[120,'crystal',0],[120,'pyramid',Math.PI],[-120,'crystal',0],[-120,'pyramid',Math.PI]]){
   await delay(250);await wheel('.shape-options',0,delta);await until('document.querySelector(".constructor-scene")?.constructorDiagnostics.scrollState.turn==='+turn);await centered('.shape-options','shape-'+id);await assertTwoForms();
  }

  await wheel('.shape-scroll',-120,0);await until('document.querySelector(".constructor-scene")?.constructorDiagnostics.scrollState.turn===0');await centered('.shape-options','shape-crystal');
  await delay(400);
  const drag=await evaluate('(()=>{const r=document.querySelector(".shape-scroll").getBoundingClientRect();return {x:r.x+r.width*.9,y:r.y+r.height/2,dx:r.width*.8}})()');
  await send('Input.dispatchMouseEvent',{type:'mousePressed',x:drag.x,y:drag.y,button:'left',buttons:1,clickCount:1});
  for(let i=1;i<=8;i++){await send('Input.dispatchMouseEvent',{type:'mouseMoved',x:drag.x-drag.dx*i/8,y:drag.y,button:'left',buttons:1});await delay(35)}
  await send('Input.dispatchMouseEvent',{type:'mouseReleased',x:drag.x-drag.dx,y:drag.y,button:'left',buttons:0,clickCount:1});
  await until('document.querySelector(".constructor-scene")?.constructorDiagnostics.scrollState.turn===Math.PI');
  await centered('.shape-options','shape-pyramid');
  assert.ok(await evaluate(parkedShape),'both alternatives remain visible after horizontal exchange');
  await wheel('.shape-scroll',0,120);await stage('numerals','.font-scroll');
  assert.equal(await evaluate('document.querySelector(".shape-pagination").hidden'),true);
  assert.ok(await evaluate('document.querySelector(".constructor-scene")?.constructorDiagnostics.dice.filter(d=>d.object.visible).length===7&&document.querySelector(".constructor-scene")?.constructorDiagnostics.dice[7].object.visible&&!document.querySelector(".constructor-scene")?.constructorDiagnostics.dice[0].object.visible'),'chosen pyramid returns with all six slots');
  await wheel('.font-scroll',0,-120);await stage('shape','.shape-scroll');
  assert.ok(await evaluate(parkedShape),'reverse from Font parks all six without losing selected form');
  assert.ok(await evaluate('document.querySelector(".constructor-scene")?.constructorDiagnostics.scrollState.turn===Math.PI'));
  await wheel('.shape-scroll',0,-120);await stage('color','.colors');
  assert.ok(await evaluate('document.querySelector(".constructor-scene")?.constructorDiagnostics.dice.filter(d=>d.object.visible).length===7&&document.querySelector(".constructor-scene")?.constructorDiagnostics.dice[7].object.visible&&!document.querySelector(".constructor-scene")?.constructorDiagnostics.dice[0].object.visible'),'return to Color retains pyramid');
  await wheel('.scene',0,120);await stage('shape','.shape-scroll');assert.ok(await evaluate(parkedShape));
  await wheel('.shape-scroll',0,120);await stage('numerals','.font-scroll');
  console.log('PASS Shape parking, both alternatives visible, pyramid identity and reverse transitions');
  await wheel('.font-scroll',0,-120);await stage('shape','.shape-scroll');
  await wheel('.shape-scroll',0,-120);await stage('color','.colors');
  await wheel('.scene',-120,0);await until('document.querySelector(".constructor-scene")?.constructorDiagnostics.groupDirection===-1');
  await wheel('.scene',0,120);await stage('shape','.shape-scroll');
  await wheel('.shape-scroll',0,120);await stage('numerals','.font-scroll');
  assert.equal(await evaluate('document.querySelector(".constructor-scene")?.constructorDiagnostics.groupDirection'),-1);
  const orbitT='document.querySelector(".constructor-scene")?.constructorDiagnostics.dice[1].lastPose.t';
  const t0=await evaluate(orbitT);await delay(200);
  assert.ok(await evaluate(orbitT)<t0,'Font satellites follow selected negative phase direction');
  console.log('PASS reversed group direction persists across Shape into Font orbit');
  const heroDragXY=await evaluate('(()=>{const r=document.querySelector(".numeral-hero-drag").getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()');
  const rotationOfHero='JSON.stringify(document.querySelector(".constructor-scene")?.constructorDiagnostics.dice[document.querySelector(".constructor-scene")?.constructorDiagnostics.focusIndex===0&&document.querySelector(".constructor-scene")?.constructorDiagnostics.scrollState.shape==="pyramid"?7:document.querySelector(".constructor-scene")?.constructorDiagnostics.focusIndex].object.quaternion.toArray())';
  const faceConfig=await evaluate('JSON.stringify(document.querySelector(".constructor-scene")?.constructorDiagnostics.configuration)');
  await send('Input.dispatchMouseEvent',{type:'mousePressed',...heroDragXY,button:'left',buttons:1,clickCount:1});
  await send('Input.dispatchMouseEvent',{type:'mouseMoved',x:heroDragXY.x+55,y:heroDragXY.y+23,button:'left',buttons:1});
  const draggedFace=await evaluate(rotationOfHero);
  await delay(250);
  assert.equal(await evaluate(rotationOfHero),draggedFace,'manual rotation holds while pointer is down');
  await send('Input.dispatchMouseEvent',{type:'mouseMoved',x:heroDragXY.x+30,y:heroDragXY.y-40,button:'left',buttons:1});
  await until(rotationOfHero+'!=='+JSON.stringify(draggedFace));
  await send('Input.dispatchMouseEvent',{type:'mouseReleased',x:heroDragXY.x+30,y:heroDragXY.y-40,button:'left',buttons:0,clickCount:1});
  const releasedFace=await evaluate(rotationOfHero);
  await delay(300);assert.equal(await evaluate(rotationOfHero),releasedFace,'idle retains actual quaternion');
  await until(rotationOfHero+'!=='+JSON.stringify(releasedFace));
  assert.equal(await evaluate('JSON.stringify(document.querySelector(".constructor-scene")?.constructorDiagnostics.configuration)'),faceConfig);
  console.log('PASS numeral hero manual rotation, idle and automatic face recovery');

  await wheel('.font-scroll',0,120,8);await until('document.querySelector(".constructor-scene")?.constructorDiagnostics.font==="avqest"&&document.querySelector(".constructor-scene")?.dataset.loadedFont==="avqest"');await centered('.font-options','font-avqest');
  await wheel('.font-options',0,120);await until('document.querySelector(".constructor-scene")?.constructorDiagnostics.font==="renata-cat"&&document.querySelector(".constructor-scene")?.dataset.loadedFont==="renata-cat"');await centered('.font-options','font-renata-cat');
  const fontInspectConfig=await evaluate('JSON.stringify(document.querySelector(".constructor-scene")?.constructorDiagnostics.configuration)');
  const fontInspectY=await evaluate('document.querySelector(".constructor-scroll").scrollTop');
  const numeralPoint=await evaluate('(()=>{const r=document.querySelector(".numeral-hero-drag").getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()');
  await send('Input.dispatchMouseEvent',{type:'mousePressed',...numeralPoint,button:'left',buttons:1,clickCount:1});
  await send('Input.dispatchMouseEvent',{type:'mouseReleased',...numeralPoint,button:'left',buttons:0,clickCount:1});
  await until('document.querySelector(".font-inspect")?.open===true');
  await until('document.querySelector(".font-inspect img").complete&&document.querySelector(".font-inspect img").naturalWidth>0');
  assert.ok(await evaluate(`(()=>{const d=document.querySelector(".font-inspect"),i=d.querySelector("img"),r=i.getBoundingClientRect();return i.getAttribute("src")==="/numerals/renata-cat.webp"&&r.width>400&&r.right<=innerWidth&&r.bottom<=innerHeight&&d.querySelector("h2").textContent==="Renata CAT"})()`),'actual selected font atlas fits desktop Inspect');
  await send('Input.dispatchKeyEvent',{type:'keyDown',key:'Escape',code:'Escape',windowsVirtualKeyCode:27});
  await send('Input.dispatchKeyEvent',{type:'keyUp',key:'Escape',code:'Escape',windowsVirtualKeyCode:27});
  await until('!document.querySelector(".font-inspect").open');
  assert.equal(await evaluate('document.querySelector(".constructor-scroll").scrollTop'),fontInspectY);
  assert.equal(await evaluate('JSON.stringify(document.querySelector(".constructor-scene")?.constructorDiagnostics.configuration)'),fontInspectConfig);
  console.log('PASS desktop font Inspect shows real numerals and preserves selection');

  await wheel('.font-scroll',0,120);await stage('numerals','.ink-panel');
  assert.equal(await evaluate('document.querySelector(".constructor-scene")?.constructorDiagnostics.groupDirection'),-1);
  const t1=await evaluate(orbitT);await delay(200);assert.ok(await evaluate(orbitT)<t1,'Ink retains negative satellite phase');
  assert.equal(await evaluate('document.querySelector(".font-panel").inert'),true);
  await wheel('.ink-options',0,120);await until('document.querySelector(".constructor-scene")?.constructorDiagnostics.ink==="silver"');await centered('.ink-options','ink-silver');
  assert.equal(await evaluate('document.querySelector(".constructor-scene")?.constructorDiagnostics.configuration.style.numeralColor'),'silver');
  assert.equal(await atmosphere(),blueAtmosphere,'ink does not control atmospheric color');

  await wheel('.font-scroll',0,120);await stage('filler','.filler-panel');
  assert.equal(await evaluate('document.querySelector(".constructor-scene")?.constructorDiagnostics.groupDirection'),-1);
  await evaluate('document.getElementById("filler-foil").click()');
  await until('document.querySelector(".constructor-scene")?.constructorDiagnostics.filler==="foil"');
  const fillerDie=await evaluate('document.querySelector(".screen").dataset.fillerFocusDie');
  assert.ok(fillerDie,'changing filler starts the review');
  await evaluate('document.querySelector(".filler-options").focus({preventScroll:true})');
  await send('Input.dispatchKeyEvent',{type:'keyDown',key:'ArrowLeft',code:'ArrowLeft',windowsVirtualKeyCode:37});
  await send('Input.dispatchKeyEvent',{type:'keyUp',key:'ArrowLeft',code:'ArrowLeft',windowsVirtualKeyCode:37});
  await until('document.querySelector(".constructor-scene")?.constructorDiagnostics.filler==="none"');
  assert.equal(await evaluate('document.querySelector(".screen").dataset.fillerFocusDie'),fillerDie);
  assert.equal(await evaluate('document.querySelector(".filler-options").getAttribute("aria-activedescendant")'),'filler-none');
  await until(atFront(fillerDie));
  const heldFiller=await evaluate(groupPoses);
  const orientation='JSON.stringify(document.querySelector(".constructor-scene")?.constructorDiagnostics.dice.find(d=>d.shape==='+JSON.stringify(fillerDie)+'&&d.object.visible).object.quaternion.toArray())';
  const firstOrientation=await evaluate(orientation);
  await until(groupPoses+'==='+JSON.stringify(heldFiller)+'&&'+orientation+'!=='+JSON.stringify(firstOrientation));
  await until(groupPoses+'!=='+JSON.stringify(heldFiller));
  console.log('PASS Filler remains on one die, turns it and resumes, with the latest filler selected');
  // The formerly focused die is still visually large but already departing.
  // A real second picker action must choose the next approaching die.
  const departedPhase='(('+poseOf(fillerDie)+'.t%(2*Math.PI)+2*Math.PI)%(2*Math.PI))';
  await until(departedPhase+'>2*Math.PI-.22&&'+departedPhase+'<2*Math.PI-.035');
  const nextFillerDie=await evaluate('(()=>{const slots=document.querySelector(".constructor-scene")?.constructorDiagnostics.dice.slice(0,7);const i=slots.findIndex(d=>d.shape==='+JSON.stringify(fillerDie)+');return slots[(i+1)%7].shape})()');
  await send('Input.dispatchKeyEvent',{type:'keyDown',key:'ArrowRight',code:'ArrowRight',windowsVirtualKeyCode:39});
  await send('Input.dispatchKeyEvent',{type:'keyUp',key:'ArrowRight',code:'ArrowRight',windowsVirtualKeyCode:39});
  await until('document.querySelector(".constructor-scene")?.constructorDiagnostics.filler==="foil"');
  assert.equal(await evaluate('document.querySelector(".screen").dataset.fillerFocusDie'),nextFillerDie);
  await until(atFront(nextFillerDie));
  console.log('PASS Filler selects the next approaching die after the previous one departs');
  const fillerConfig=await evaluate('JSON.stringify(document.querySelector(".constructor-scene")?.constructorDiagnostics.configuration)'),fillerY=await evaluate('document.querySelector(".constructor-scroll").scrollTop');
  await doubleInspect();
  assert.ok(await evaluate('document.querySelector(".filler-panel").inert'));
  await wheel('[data-inspect-description]',0,-120);
  await until('document.querySelector(".constructor-scene")?.constructorDiagnostics.inspectPhase==="group"&&!document.querySelector(".filler-panel").inert');
  assert.equal(await evaluate('document.querySelector(".constructor-scroll").scrollTop'),fillerY,'vertical gesture exits without moving stage');
  assert.equal(await evaluate('JSON.stringify(document.querySelector(".constructor-scene")?.constructorDiagnostics.configuration)'),fillerConfig);
  console.log('PASS Filler double-click inspection and vertical exit');
  await wheel('.scene',-120,0);await until('document.querySelector(".constructor-scene")?.constructorDiagnostics.groupDirection===-1');
  await wheel('.scene',120,0);await until('document.querySelector(".constructor-scene")?.constructorDiagnostics.groupDirection===1');
  console.log('PASS Filler horizontal wheel controls group direction');
  assert.equal(await atmosphere(),blueAtmosphere,'filler and stage do not recolor the background');
  await evaluate('document.getElementById("filler-none").click()');
  await until('document.querySelector(".constructor-scene")?.constructorDiagnostics.filler==="none"');
  await wheel('.filler-options',0,-120);
  assert.equal(await evaluate('document.querySelector(".constructor-scene")?.constructorDiagnostics.filler'),'none','desktop grid is not a looping carousel');

  assert.deepEqual(await box(),initial);
  await wheel('.scene',0,-120);await stage('numerals','.font-scroll');
  // Simulate the reported resting position just short of the ideal stop.
  await evaluate('document.querySelector(".constructor-scroll").style.scrollSnapType="none"');
  const positions=await stops();
  const off=positions[2]-1;
  await evaluate('document.querySelector(".constructor-scroll").scrollTo(0,'+off+')');
  await until('Math.abs(document.querySelector(".constructor-scroll").scrollTop-'+off+')<.8');
  await until('!document.querySelector(".constructor-scene")?.constructorDiagnostics.sceneMoving&&!document.querySelector(".font-scroll").inert');
  assert.ok(await evaluate('document.querySelector(".constructor-scroll").scrollTop<'+positions[2]));
  assert.equal(await evaluate('document.querySelector(".font-scroll").inert'),false);
  assert.ok(await evaluate('document.querySelector(".constructor-scene")?.constructorDiagnostics.scrollState.numeralTransition===1&&document.querySelector(".constructor-scene")?.constructorDiagnostics.scrollState.fillerTransition===0'));

  const between=(positions[2]+positions[3])/2;
  await evaluate('document.querySelector(".constructor-scroll").scrollTo(0,'+between+')');
  await until('(()=>{const a=getComputedStyle(document.querySelector(".font-panel")),b=getComputedStyle(document.querySelector(".ink-panel"));return Number(a.opacity)>.25&&Number(a.opacity)<.75&&Number(b.opacity)>.25&&Number(b.opacity)<.75&&new DOMMatrix(a.transform).m42<0&&new DOMMatrix(b.transform).m42>0})()');
  assert.deepEqual(await box(),initial,'canvas fixed during panel slide');
  assert.deepEqual(await regions(),initialRegions,'all three regions stay fixed during slide');
  assert.ok(await evaluate('(()=>{const a=new DOMMatrix(getComputedStyle(document.querySelector(".font-question")).transform),b=new DOMMatrix(getComputedStyle(document.querySelector(".ink-question")).transform);return a.m41<0&&b.m41>0&&a.m42===0&&b.m42===0})()'),'questions slide horizontally');
  await evaluate('document.querySelector(".constructor-scroll").scrollTo(0,'+positions[2]+')');
  await stage('numerals','.font-panel');
  // Freeze motion for a deterministic real pointer hit, not a direct state setter.
  await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
  assert.deepEqual(await cssMotionDurations(), ['0s', '0s']);
  await until('document.querySelector(".colors").dataset.looping==="false"');
  for(const selector of selectors){
   const p=await inspect(selector);assert.equal(p.loop,selector==='.shape-options'?'true':'false');assert.equal(p.copies,1);assert.equal(p.selected,1);assert.equal(p.scale,1);
  }

  const point=await evaluate('(()=>{const r=document.querySelector(".scene canvas").getBoundingClientRect(),p=document.querySelector(".constructor-scene")?.constructorDiagnostics.dice[1].lastPose;return {x:r.x+r.width*(.5+p.screenX/1.12),y:r.y+r.height*(.5+p.screenY/1.12)}})()');
  await send('Input.dispatchMouseEvent',{type:'mousePressed',...point,button:'left',buttons:1,clickCount:1});
  await send('Input.dispatchMouseEvent',{type:'mouseReleased',...point,button:'left',buttons:0,clickCount:1});
  await until('document.querySelector(".constructor-scene")?.constructorDiagnostics.focusIndex===1');
  assert.equal(await evaluate('document.querySelector(".constructor-scene")?.constructorDiagnostics.dice[1].object.position.z'),1.3);
  assert.equal(await evaluate('document.querySelectorAll(".scene canvas").length'),1);
  const assertMobileGallery=async (selector,h)=>{
   const p=await evaluate(`(()=>{const t=document.querySelector("${selector}"),panel=t.closest(".color-panel"),c=panel.querySelector(".picker-current"),r=t.getBoundingClientRect(),screen=document.querySelector(".screen").getBoundingClientRect(),f=t.querySelector('[data-copy="1"] [data-selected=true] .picker-face'),b=f.getBoundingClientRect();return {width:r.width,screenWidth:screen.width,face:b.width,bottom:b.bottom,trackBottom:r.bottom,caption:c?.textContent,captionSize:c?parseFloat(getComputedStyle(c).fontSize):0,selected:t.querySelector('[data-copy="1"] [data-selected=true]')?.getAttribute("aria-label"),mask:getComputedStyle(t).maskImage,ring:getComputedStyle(f).boxShadow}})()`);
   assert.ok(p.caption===p.selected&&p.captionSize>=16&&Math.abs(p.width-p.screenWidth)<2&&p.face>=Math.min(p.screenWidth*.30,(await evaluate('document.querySelector(".screen").clientHeight'))*.19)-1&&p.bottom>p.trackBottom+5&&p.mask==='none'&&!p.ring.includes('3.5px'),JSON.stringify(p));
  };
  for(const [w,h] of [[320,360],[320,410],[320,580],[390,520],[390,844],[430,932]]){
   await send('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:1,mobile:false});await delay(200);
   const mobileRegions=await regions();
   await assertAtmosphere(true);
   await until('Array.from(document.querySelectorAll(".picker-track")).every(t=>t.getAttribute("aria-orientation")==="horizontal"&&getComputedStyle(t).scrollSnapType==="x mandatory")');
    await assertSharedSwatches();
    await assertDirectionalBlur();
   const sceneWidth=await evaluate('document.querySelector(".scene").getBoundingClientRect().width');
   assert.ok(sceneWidth>=319.9&&sceneWidth<=390.1,'scene min/max');
   if(h<=410)assert.ok(mobileRegions[1][3]<sceneWidth,'short screen crops scene');
   for(const [step,panel] of [[0,'.color-panel:not(.shape-panel):not(.font-panel):not(.ink-panel):not(.filler-panel)'],[1,'.shape-panel'],[2,'.font-panel'],[3,'.ink-panel'],[4,'.filler-panel']]){
    const target=(await stops())[step];await evaluate('document.querySelector(".constructor-scroll").scrollTo(0,'+target+')');
    await until('!document.querySelector('+JSON.stringify(panel)+').inert');
    const bounds=await evaluate('('+(function(panel){const p=document.querySelector(panel),tracks=[...p.querySelectorAll('.picker-track')],a=document.querySelector('.picker-viewport').getBoundingClientRect(),q=document.querySelector('.question').getBoundingClientRect(),scene=document.querySelector('.scene-viewport').getBoundingClientRect();return {top:tracks[0].getBoundingClientRect().top,bottom:Math.max(...Array.from(p.children).map(e=>e.getBoundingClientRect().bottom)),footer:a.bottom,question:q.bottom,sceneTop:scene.top,sceneBottom:scene.bottom,transparent:getComputedStyle(p).backgroundColor==='rgba(0, 0, 0, 0)',overflow:document.documentElement.scrollWidth>innerWidth}}).toString()+')('+JSON.stringify(panel)+')');
    assert.ok(!bounds.overflow&&bounds.transparent&&bounds.question<=bounds.sceneTop+1&&bounds.top>=bounds.sceneBottom-1&&bounds.bottom<=bounds.footer+1,JSON.stringify({w,h,panel,bounds}));
    assert.deepEqual(await regions(),mobileRegions,'fixed regions on every stage');
    if(step===0||step===3||step===4)await assertMobileGallery(['.colors',null,null,'.ink-options','.filler-options'][step],h);
    if(step===1){await assertTwoForms();await assertShapeIndicator(await evaluate('document.querySelector(".constructor-scene")?.constructorDiagnostics.scrollState.shape==="pyramid"?1:0'))}
    else assert.equal(await evaluate('document.querySelector(".shape-pagination").hidden'),true);
    await assertFontClear();
   }
   console.log('PASS layout '+w+'x'+h);
  }
  // The wide grid is determined by available width, independent of input device.
  for(const [w,h] of [[960,768],[1024,600],[1440,900],[1844,786],[1920,1080]]){
   await send('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:1,mobile:false});
   await delay(250);
   await until('Array.from(document.querySelectorAll(".picker-track:not(.filler-options)")).every(t=>t.getAttribute("aria-orientation")==="vertical"&&getComputedStyle(t).scrollSnapType==="y mandatory")');
   const layout=await assertWideComposition();
   await assertAtmosphere();
   await assertPickerEdges();
   const proportions=await assertReferenceComposition();
   if(w===1844){
    assert.ok(Math.abs(proportions.center-.673)<.015&&Math.abs(proportions.questionWidth-.355)<.015,JSON.stringify(proportions));
    assert.ok(proportions.questionHeight>=116&&proportions.questionHeight<=130&&proportions.questionFont>=36&&proportions.questionFont<=41,JSON.stringify(proportions));
    assert.ok(proportions.questionTop>=await evaluate('document.querySelector(".topbar").getBoundingClientRect().bottom-1')&&proportions.questionRight<proportions.cartLeft,JSON.stringify(proportions));
   }
   const fixed=await regions();
   for(const [step,panel] of [[0,'.colors'],[1,'.shape-options'],[2,'.font-options'],[3,'.ink-options'],[4,'.filler-options']]){
    await evaluate('document.querySelector(".constructor-scroll").scrollTo(0,'+(await stops())[step]+')');
    await until('!document.querySelector('+JSON.stringify(panel)+').closest("[inert]")');
    await assertWideComposition();
    await assertPickerPaint();
    await assertPickerText();
    if(step===1){await assertTwoForms();await assertShapeIndicator(await evaluate('document.querySelector(".constructor-scene")?.constructorDiagnostics.scrollState.shape==="pyramid"?1:0'))}
    else assert.equal(await evaluate('document.querySelector(".shape-pagination").hidden'),true);
    assert.equal(await evaluate('document.querySelector(".desktop-steps [aria-current=step]").dataset.stageTarget'),String(step),'desktop navigation follows actual stage');
    assert.deepEqual(await regions(),fixed,'stable desktop regions across stages');
   }
   if(w===1440){
    const xy=await evaluate('(()=>{const r=document.querySelector(".desktop-steps button:first-child").getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()');
    await send('Input.dispatchMouseEvent',{type:'mousePressed',...xy,button:'left',buttons:1,clickCount:1});
    await send('Input.dispatchMouseEvent',{type:'mouseReleased',...xy,button:'left',buttons:0,clickCount:1});
    await stage('color','.colors');
   }
   console.log('PASS intrinsic wide composition '+w+'x'+h+'; scene '+layout.scene);
  }
  await send('Emulation.setDeviceMetricsOverride',{width:768,height:1024,deviceScaleFactor:1,mobile:false});
  await delay(200);
  assert.ok(await evaluate('document.querySelector(".picker-viewport").getBoundingClientRect().top>=document.querySelector(".scene-viewport").getBoundingClientRect().bottom-1'),'narrow tablet retains stacked composition');
  await send('Emulation.setDeviceMetricsOverride',{width:928,height:544,deviceScaleFactor:1,mobile:false});
  await delay(200);
  await assertWideComposition();
  await assertReferenceComposition();
  await send('Emulation.setDeviceMetricsOverride',{width:927,height:544,deviceScaleFactor:1,mobile:false});
  await delay(200);
  assert.ok(await evaluate('getComputedStyle(document.querySelector(".topbar-menu-toggle")).display!=="none"'),'below minimum width, stacked composition');
  await send('Emulation.setDeviceMetricsOverride',{width:1280,height:543,deviceScaleFactor:1,mobile:false});
  await delay(200);
  assert.ok(await evaluate('getComputedStyle(document.querySelector(".topbar-menu-toggle")).display!=="none"'),'below minimum height, stacked composition');
  // A real horizontal touch gesture in the lower picker must not move the vertical stage.
  await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});
  await send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:1});
  await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'no-preference'}]});
  await until('document.querySelector(".ink-options").dataset.looping==="true"');
  await evaluate('document.querySelector(".constructor-scroll").scrollTo(0,'+(await stops())[3]+')');
  await stage('numerals','.ink-panel');
  const stageY=await evaluate('document.querySelector(".constructor-scroll").scrollTop');
  const before=await evaluate('document.querySelector(".constructor-scene")?.constructorDiagnostics.ink');
  const touch=await evaluate('(()=>{const r=document.querySelector(".ink-options").getBoundingClientRect();return {x:r.x+r.width*.76,y:r.y+r.height/2,dx:85}})()');
  await send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:touch.x,y:touch.y}]});
  for(let i=1;i<=12;i++){
   await send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:touch.x-touch.dx*i/12,y:touch.y}]});
   await delay(42);
  }
  await send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  await until('document.querySelector(".constructor-scene")?.constructorDiagnostics.ink!=='+JSON.stringify(before));
  await delay(500);
  assert.equal(await evaluate('document.querySelector(".constructor-scroll").scrollTop'),stageY);
  const ink=await evaluate('document.querySelector(".constructor-scene")?.constructorDiagnostics.ink');
  await centered('.ink-options','ink-'+ink);
  console.log('PASS mobile horizontal touch without vertical movement');
  await evaluate('document.querySelector(".constructor-scroll").style.scrollSnapType=""');
  await send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:touch.x,y:touch.y}]});
  for(let i=1;i<=12;i++){
   await send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:touch.x,y:touch.y-520*i/12}]});
   await delay(28);
  }
  await send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  await stage('filler','.filler-panel');
  console.log('PASS mobile vertical swipe from picker');
  await testGrab(true);
  console.log('PASS animated touch Grab on Filler');
  await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
  await evaluate('document.querySelector(".constructor-scroll").scrollTo(0,0)');
  await stage('color','.scene');
  await until('document.querySelector(".constructor-scene")?.constructorDiagnostics.scrollState.transition===0');
  const tapPoint=await until('(()=>{const ds=document.querySelector(".constructor-scene")?.constructorDiagnostics.dice.filter(d=>d.object?.visible);const target=ds.filter(d=>d.lastPose.screenRadius>.035&&ds.every(other=>other===d||other.lastPose.z<=d.lastPose.z||Math.hypot(other.lastPose.screenX-d.lastPose.screenX,other.lastPose.screenY-d.lastPose.screenY)>other.lastPose.screenRadius+.015)).sort((a,b)=>b.lastPose.z-a.lastPose.z)[1];if(!target)return null;const p=target.lastPose,r=document.querySelector(".scene canvas").getBoundingClientRect();return {shape:target.shape,x:r.x+r.width*(.5+p.screenX/1.12),y:r.y+r.height*(.5+p.screenY/1.12)}})()');
  const {shape:tapDie,...tapXY}=tapPoint;
  await send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[tapXY]});
  await send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  await until('document.querySelector(".screen").dataset.colorFocusDie==='+JSON.stringify(tapDie)+'&&'+atFront(tapDie));
  console.log('PASS mobile Color tap with reduced motion');
  const groupSwipePoint=await evaluate('(()=>{const r=document.querySelector(".scene").getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()');
  async function groupSwipe(dx){
   await send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[groupSwipePoint]});
   for(let i=1;i<=5;i++){await send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:groupSwipePoint.x+dx*i/5,y:groupSwipePoint.y}]});await delay(35)}
   await send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  }
  await groupSwipe(80);await until('document.querySelector(".constructor-scene")?.constructorDiagnostics.groupDirection===-1');
  await groupSwipe(-80);await until('document.querySelector(".constructor-scene")?.constructorDiagnostics.groupDirection===1');
  assert.equal(await evaluate('document.querySelector(".constructor-scroll").scrollTop'),0);
  console.log('PASS mobile group swipe and reverse in reduced motion');
  await testGrab(true);
  // Cancellation is not a tap; the same captured gesture releases its focus.
  const {i:cancelIndex,...cancelXY}=await grabPoint();
  await send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[cancelXY]});
  await until('document.querySelector(".screen").dataset.grab==="true"');
  await send('Input.dispatchTouchEvent',{type:'touchCancel',touchPoints:[]});
  await until('document.querySelector(".screen").dataset.grab!=="true"&&document.querySelector(".constructor-scene")?.constructorDiagnostics.dice.every(d=>d.inspectDim===1)');
  assert.equal(await evaluate('document.querySelector(".constructor-scene")?.constructorDiagnostics.inspectPhase'),'group');
  // A swipe begun on the grab region before the threshold still changes stage.
  const {i:swipeIndex,...swipeXY}=await grabPoint();
  await send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[swipeXY]});
  await send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:swipeXY.x,y:swipeXY.y-85}]});
  await send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  await stage('shape','.shape-scroll');
  await assertTwoForms();
  const swipeForm=async(dx)=>{
   const p=await evaluate('(()=>{const r=document.querySelector(".shape-options").getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()');
   const previous=await evaluate('document.querySelector(".constructor-scene")?.constructorDiagnostics.scrollState.shape');
   const previousY=await evaluate('document.querySelector(".constructor-scroll").scrollTop');
   await send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[p]});
   await send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:p.x+dx,y:p.y}]});
   await send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
   await until('document.querySelector(".constructor-scene")?.constructorDiagnostics.scrollState.shape!=='+JSON.stringify(previous));
   assert.equal(await evaluate('document.querySelector(".constructor-scroll").scrollTop'),previousY);
   await assertTwoForms();
  };
  await swipeForm(-90);await swipeForm(-90);await swipeForm(90);await swipeForm(90);
  const firstShape=await evaluate('document.querySelector(".constructor-scene")?.constructorDiagnostics.scrollState.shape');
  await testGrab(true);
  const {i:shapeGrabIndex,...shapeXY}=await grabPoint();
  const shapeDx=firstShape==='pyramid'?100:-100;
  await send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[shapeXY]});
  await send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:shapeXY.x+shapeDx,y:shapeXY.y}]});
  await send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  await until('document.querySelector(".constructor-scene")?.constructorDiagnostics.scrollState.shape!=='+JSON.stringify(firstShape)+'&&!document.querySelector(".shape-scroll").classList.contains("is-dragging")');
  await testGrab(true);
  console.log('PASS touchCancel, quick vertical swipe and both D4 forms');
  await evaluate('document.querySelector(".constructor-scroll").scrollTo(0,'+(await stops())[4]+')');await stage('filler','.filler-panel');
  await testGrab(true);
  console.log('PASS mobile Grab on Color, Shape and Filler preserves configuration and Inspect UI');
  await evaluate('document.querySelector(".constructor-scroll").scrollTo(0,0)');await stage('color','.scene');
  await delay(350);
  const beforeMobileInspect=await inspectLayout();
  const mobileHit=await groupHit();
  const mobileConfig=await evaluate('JSON.stringify(document.querySelector(".constructor-scene")?.constructorDiagnostics.configuration)');
  for(let i=0;i<2;i++){
   await send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[mobileHit]});
   await send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  }
  await until('document.querySelector(".constructor-scene")?.constructorDiagnostics.inspectPhase==="inspect"');
  const mobileInspect=await inspectLayout();
  assert.ok(mobileInspect.font>=15&&mobileInspect.descInside&&mobileInspect.descWidth>=240&&mobileInspect.infoBottom<=845&&Math.abs(mobileInspect.scene[2]-beforeMobileInspect.scene[2])<2&&Math.abs(mobileInspect.center-.5)<.01,JSON.stringify(mobileInspect));
  const swipeStart=await evaluate('(()=>{const r=document.querySelector("[data-inspect-description]").getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()');
  const mobileIndex=await evaluate('document.querySelector(".constructor-scene")?.constructorDiagnostics.inspectIndex');
  async function inspectSwipe(dx,dy){
   await send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[swipeStart]});
   for(let i=1;i<=5;i++){await send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:swipeStart.x+dx*i/5,y:swipeStart.y+dy*i/5}]});await delay(20)}
   await send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  }
  await inspectSwipe(-65,0);
  await until('document.querySelector(".constructor-scene")?.constructorDiagnostics.inspectPhase==="inspect"&&document.querySelector(".constructor-scene")?.constructorDiagnostics.inspectIndex==='+((mobileIndex+1)%7));
  await inspectSwipe(0,-65);
  await until('document.querySelector(".constructor-scene")?.constructorDiagnostics.inspectPhase==="group"');
  assert.equal(await evaluate('document.querySelector(".constructor-scroll").scrollTop'),0);
  assert.equal(await evaluate('JSON.stringify(document.querySelector(".constructor-scene")?.constructorDiagnostics.configuration)'),mobileConfig);
  console.log('PASS mobile double tap, horizontal neighbor, vertical swipe exit with reduced motion');
  const debugUrl=new URL(base);debugUrl.searchParams.set('debug','1');debugUrl.hash='';
  await send('Page.navigate',{url:debugUrl.href});
  await until('location.search.includes("debug=1")&&document.querySelector(".constructor-scene")?.constructorDiagnostics&&document.querySelector(".constructor-scene")?.dataset.modelsLoaded==="8"');
  assert.equal(await evaluate('document.querySelector(".trajectory-controls").hidden'),false);
  assert.ok(await evaluate('!document.querySelector(".motion-debug").hidden'),'debug controls available');
  await evaluate('document.querySelector(".motion-debug").open=true;document.querySelector("[data-motion-pause]").click()');
  await until('document.querySelector(".constructor-scene")?.constructorDiagnostics.motionPaused');
  await evaluate('(()=>{const el=document.querySelector("[data-motion-seek]");el.value="0.5";el.dispatchEvent(new Event("input"))})()');
  await until('Math.abs(document.querySelector(".constructor-scene")?.constructorDiagnostics.sceneProgress-.5)<1e-6');
  await evaluate('document.querySelector("[data-motion-step]").click()');
  await until('document.querySelector(".constructor-scene")?.constructorDiagnostics.sceneProgress<.5');
  await evaluate('document.querySelector("[data-motion-pause]").click();document.querySelector(".motion-debug").open=false');
  await until('!document.querySelector(".constructor-scene")?.constructorDiagnostics.motionPaused&&document.querySelector(".constructor-scene")?.constructorDiagnostics.sceneProgress===0');
  await evaluate('document.querySelector("[data-path=trefoil]").click()');
  await until('document.querySelector(".constructor-scene")?.dataset.activeTrajectory==="trefoil"');
  assert.deepEqual(errors,[]);
  console.log('PASS explicit debug path picker');
  console.log('PASS vertical wheel, Shift+wheel, native horizontal wheel, drag, fractional endpoint, click; '+await evaluate('navigator.userAgent'));
 }finally{
  socket?.close();browser.kill();await delay(400);
  try{rmSync(profile,{recursive:true,force:true})}catch{}
 }
});
