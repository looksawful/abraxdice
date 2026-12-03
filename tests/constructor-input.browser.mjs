import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawn} from 'node:child_process';
import {evaluationValue,waitForValue} from './browser-assertions.mjs';

const executable=process.env.CHROME_PATH||[
 'C:/Program Files/Google/Chrome/Application/chrome.exe',
 '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome','/usr/bin/google-chrome','/usr/bin/chromium'
].find(existsSync);
const base=process.env.ABRAXDICE_PREVIEW_URL||'http://127.0.0.1:4178/';
const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));

test('constructor input works at fractional desktop snap positions', {timeout:150000}, async()=>{
 assert.ok(executable,'Set CHROME_PATH to Chrome or Opera; start npm run preview:color');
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
  const until=expression=>waitForValue(evaluate,expression,{attempts:100,check:()=>assert.deepEqual(errors,[]),onTimeout:async()=>JSON.stringify(await evaluate('({trace:window.inputTrace,focus:document.hasFocus(),visibility:document.visibilityState,y:scrollY,color:window.preview.selected[0],colorX:document.querySelector(".colors").scrollLeft,colorHit:(()=>{const r=document.querySelector(".colors").getBoundingClientRect();return document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.outerHTML.slice(0,200)})(),stage:window.preview.scrollState,filler:window.preview.filler,x:document.querySelector(".filler-options").scrollLeft,rect:[...document.querySelectorAll(".filler-option")].map(e=>[e.dataset.filler,e.getBoundingClientRect().x]),hit:(()=>{const r=document.querySelector(".filler-options").getBoundingClientRect();return document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.outerHTML.slice(0,200)})()})'))});
  await send('Runtime.enable');await send('Page.enable');await send('Page.bringToFront');await send('Emulation.setFocusEmulationEnabled',{enabled:true});
  await send('Emulation.setDeviceMetricsOverride',{width:1280,height:779,deviceScaleFactor:1.25,mobile:false});
  await send('Page.navigate',{url:base});
  await until('document.documentElement.dataset.modelsLoaded==="8"');
  await until('document.visibilityState==="visible"&&document.hasFocus()');
  const box=()=>evaluate('(()=>{const r=document.querySelector(".scene canvas").getBoundingClientRect();return [r.x,r.y,r.width,r.height]})()');
  const stops=()=>evaluate('[...document.querySelectorAll(".scroll-stop")].map(e=>e.getBoundingClientRect().top+scrollY)');
  const stage=(name,selector)=>until('window.preview.scrollState.stage==="'+name+'"&&!document.querySelector("'+selector+'").inert');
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

  const initial=await box();
  const selectors=['.colors','.shape-options','.font-options','.ink-options','.filler-options'];
  function inspectPicker(selector){
   const e=document.querySelector(selector);
   if(!e)return null;
   const items=[...e.querySelectorAll('.picker-item')],x=e.scrollLeft+e.clientWidth/2;
   const nearest=items.reduce((a,b)=>Math.abs(a.offsetLeft+a.offsetWidth/2-x)<=Math.abs(b.offsetLeft+b.offsetWidth/2-x)?a:b);
   const adjacent=items[items.indexOf(nearest)+1]||items[items.indexOf(nearest)-1];
   const scale=b=>parseFloat(getComputedStyle(b.firstElementChild).scale)||1;
   return {id:nearest.id||e.getAttribute('aria-activedescendant'),center:Math.abs(nearest.offsetLeft+nearest.offsetWidth/2-x),scale:scale(nearest),side:scale(adjacent),
    loop:e.dataset.looping,snap:getComputedStyle(e).scrollSnapType,copies:e.querySelectorAll('[data-copy]').length,selected:e.querySelectorAll('[data-copy="1"] [aria-selected=true]').length,
    active:e.getAttribute('aria-activedescendant'),width:e.clientWidth};
  }
  const pickerExpression=selector=>'('+inspectPicker.toString()+')('+JSON.stringify(selector)+')';
  const inspect=selector=>evaluate(pickerExpression(selector));
  const centered=async(selector,id)=>{
   const expression=pickerExpression(selector);
   await until('(()=>{const p='+expression+';return p.active==='+JSON.stringify(id)+'&&p.center<2&&p.scale>p.side+.05})()');
   const p=await inspect(selector);assert.equal(p.selected,1);assert.ok(p.scale>1.1,p);
  };
  // All five selectors share the same looping geometry and accessible selection.
  for(const selector of selectors){
   const p=await inspect(selector);
   assert.ok(p,selector+' exists');
   assert.equal(p.loop,'true',selector+' loops');
   assert.equal(p.snap,'x mandatory');
   assert.equal(p.copies,3);
   assert.equal(p.selected,1);
  }
  await centered('.colors','color-red');
  assert.equal(await evaluate('document.querySelector(".trajectory-controls").hidden'),true);
  assert.equal(await evaluate('document.documentElement.dataset.activeTrajectory'),'eight');
  assert.equal(await evaluate('document.querySelector(".filler-options").dataset.layout'),'carousel');
  assert.equal(await evaluate('document.querySelectorAll(".filler-layout-controls").length'),0);

  // Tap an unobscured moving die, not the current foreground. Verify the
  // actual rendered pose stops and then resumes, rather than a UI-only flag.
  const colorPoint=await until('(()=>{const dice=window.preview.dice.filter(d=>d.object?.visible);const r=document.querySelector(".scene canvas").getBoundingClientRect();const target=dice.filter(d=>d.shape!=="d20"&&d.lastPose.screenRadius>.035&&dice.every(other=>other===d||other.lastPose.z<=d.lastPose.z||Math.hypot(other.lastPose.screenX-d.lastPose.screenX,other.lastPose.screenY-d.lastPose.screenY)>other.lastPose.screenRadius+.015)).sort((a,b)=>b.lastPose.screenRadius-a.lastPose.screenRadius)[0];if(!target)return null;const p=target.lastPose;return {shape:target.shape,x:r.x+r.width*(.5+p.screenX/1.12),y:r.y+r.height*(.5+p.screenY/1.12)}})()');
  const {shape:colorDie,...colorXY}=colorPoint;
  await send('Input.dispatchMouseEvent',{type:'mousePressed',...colorXY,button:'left',buttons:1,clickCount:1});
  await send('Input.dispatchMouseEvent',{type:'mouseReleased',...colorXY,button:'left',buttons:0,clickCount:1});
  await until('document.querySelector(".screen").dataset.colorFocusDie==='+JSON.stringify(colorDie));
  const poseOf=shape=>'window.preview.dice.find(d=>d.shape==='+JSON.stringify(shape)+'&&d.object.visible).lastPose';
  const atFront=shape=>'(()=>{const p='+poseOf(shape)+';return Math.hypot(p.screenX,p.screenY)<1e-7&&p.screenRadius>.30})()';
  const groupPoses='JSON.stringify(window.preview.dice.filter(d=>d.object.visible).map(d=>[d.lastPose.x,d.lastPose.y,d.lastPose.z]))';
  await until(atFront(colorDie));
  const heldColor=await evaluate(groupPoses);
  await delay(450);
  assert.equal(await evaluate(groupPoses),heldColor);
  await until(groupPoses+'!=='+JSON.stringify(heldColor));
  console.log('PASS Color clicked die holds in front and orbit resumes');

  await until('window.preview.selected[0]==="red"');
  await wheel('.colors',0,120,8);await until('window.preview.selected[0]==="blue"');await centered('.colors','color-blue');
  await wheel('.scene',0,120);await stage('shape','.shape-scroll');
  await wheel('.shape-options',0,120,8);await until('window.preview.scrollState.turn===Math.PI');await centered('.shape-options','shape-pyramid');
  await wheel('.shape-scroll',-120,0);await until('window.preview.scrollState.turn===0');await centered('.shape-options','shape-crystal');
  await delay(400);
  const drag=await evaluate('(()=>{const r=document.querySelector(".shape-scroll").getBoundingClientRect();return {x:r.x+r.width*.9,y:r.y+r.height/2,dx:r.width*.8}})()');
  await send('Input.dispatchMouseEvent',{type:'mousePressed',x:drag.x,y:drag.y,button:'left',buttons:1,clickCount:1});
  for(let i=1;i<=8;i++){await send('Input.dispatchMouseEvent',{type:'mouseMoved',x:drag.x-drag.dx*i/8,y:drag.y,button:'left',buttons:1});await delay(35)}
  await send('Input.dispatchMouseEvent',{type:'mouseReleased',x:drag.x-drag.dx,y:drag.y,button:'left',buttons:0,clickCount:1});
  await until('window.preview.scrollState.turn===Math.PI');
  await centered('.shape-options','shape-pyramid');
  await wheel('.shape-scroll',0,120);await stage('numerals','.font-scroll');
  await wheel('.font-scroll',0,120,8);await until('window.preview.font==="avqest"&&document.documentElement.dataset.loadedFont==="avqest"');await centered('.font-options','font-avqest');
  await wheel('.font-options',0,120,8);await until('window.preview.font==="renata-cat"&&document.documentElement.dataset.loadedFont==="renata-cat"');await centered('.font-options','font-renata-cat');
  await wheel('.font-scroll',0,120);await stage('numerals','.ink-panel');
  assert.equal(await evaluate('document.querySelector(".font-panel").inert'),true);
  await wheel('.ink-options',0,120,8);await until('window.preview.ink==="silver"');await centered('.ink-options','ink-silver');
  assert.equal(await evaluate('window.preview.configuration.style.numeralColor'),'silver');

  await wheel('.font-scroll',0,120);await stage('filler','.filler-panel');
  await wheel('.filler-options',0,120,8);
  await until('window.preview.filler==="glow"');
  const fillerDie=await evaluate('document.querySelector(".screen").dataset.fillerFocusDie');
  assert.ok(fillerDie,'changing filler starts the review');
  await evaluate('document.querySelector(".filler-options").focus({preventScroll:true})');
  await send('Input.dispatchKeyEvent',{type:'keyDown',key:'ArrowRight',code:'ArrowRight',windowsVirtualKeyCode:39});
  await send('Input.dispatchKeyEvent',{type:'keyUp',key:'ArrowRight',code:'ArrowRight',windowsVirtualKeyCode:39});
  await until('window.preview.filler==="moss"');
  assert.equal(await evaluate('document.querySelector(".screen").dataset.fillerFocusDie'),fillerDie);
  await centered('.filler-options','filler-moss');
  await until(atFront(fillerDie));
  const heldFiller=await evaluate(groupPoses);
  const orientation='JSON.stringify(window.preview.dice.find(d=>d.shape==='+JSON.stringify(fillerDie)+'&&d.object.visible).object.quaternion.toArray())';
  const firstOrientation=await evaluate(orientation);
  await until(groupPoses+'==='+JSON.stringify(heldFiller)+'&&'+orientation+'!=='+JSON.stringify(firstOrientation));
  await until(groupPoses+'!=='+JSON.stringify(heldFiller));
  console.log('PASS Filler remains on one die, turns it and resumes, with the latest filler selected');
  // The formerly focused die is still visually large but already departing.
  // A real second picker action must choose the next approaching die.
  const departedPhase='(('+poseOf(fillerDie)+'.t%(2*Math.PI)+2*Math.PI)%(2*Math.PI))';
  await until(departedPhase+'>.035&&'+departedPhase+'<.22');
  const nextFillerDie=await evaluate('(()=>{const slots=window.preview.dice.slice(0,7);const i=slots.findIndex(d=>d.shape==='+JSON.stringify(fillerDie)+');return slots[(i+6)%7].shape})()');
  await send('Input.dispatchKeyEvent',{type:'keyDown',key:'ArrowLeft',code:'ArrowLeft',windowsVirtualKeyCode:37});
  await send('Input.dispatchKeyEvent',{type:'keyUp',key:'ArrowLeft',code:'ArrowLeft',windowsVirtualKeyCode:37});
  await until('window.preview.filler==="glow"');
  assert.equal(await evaluate('document.querySelector(".screen").dataset.fillerFocusDie'),nextFillerDie);
  await until(atFront(nextFillerDie));
  console.log('PASS Filler selects the next approaching die after the previous one departs');
  await wheel('.filler-options',0,-120,8);await until('window.preview.filler==="none"');
  await wheel('.filler-options',0,-120,8);await until('window.preview.filler==="stones"');await centered('.filler-options','filler-stones');

  assert.deepEqual(await box(),initial);
  await wheel('.filler-options',0,-120);await stage('numerals','.font-scroll');
  // Simulate the reported resting position just short of the ideal stop.
  await evaluate('document.documentElement.style.scrollSnapType="none"');
  const positions=await stops();
  const off=positions[2]-1;
  await evaluate('window.scrollTo(0,'+off+')');
  await until('Math.abs(scrollY-'+off+')<.8');
  await delay(650);
  assert.ok(await evaluate('scrollY<'+positions[2]));
  assert.equal(await evaluate('document.querySelector(".font-scroll").inert'),false);
  assert.ok(await evaluate('window.preview.scrollState.numeralTransition===1&&window.preview.scrollState.fillerTransition===0'));

  // Freeze motion for a deterministic real pointer hit, not a direct state setter.
  await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
  await until('document.querySelector(".colors").dataset.looping==="false"');
  for(const selector of selectors){
   const p=await inspect(selector);assert.equal(p.loop,'false');assert.equal(p.copies,1);assert.equal(p.selected,1);assert.equal(p.scale,1);
  }

  const point=await evaluate('(()=>{const r=document.querySelector(".scene canvas").getBoundingClientRect(),p=window.preview.dice[1].lastPose;return {x:r.x+r.width*(.5+p.screenX/1.12),y:r.y+r.height*(.5+p.screenY/1.12)}})()');
  await send('Input.dispatchMouseEvent',{type:'mousePressed',...point,button:'left',buttons:1,clickCount:1});
  await send('Input.dispatchMouseEvent',{type:'mouseReleased',...point,button:'left',buttons:0,clickCount:1});
  await until('window.preview.focusIndex===1');
  assert.equal(await evaluate('window.preview.dice[1].object.position.z'),1.3);
  assert.equal(await evaluate('document.querySelectorAll(".scene canvas").length'),1);
  for(const [w,h] of [[320,580],[390,844],[430,932]]){
   await send('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:1,mobile:false});await delay(200);
   for(const [step,panel] of [[0,'.color-panel:not(.shape-panel):not(.font-panel):not(.ink-panel):not(.filler-panel)'],[1,'.shape-panel'],[2,'.font-panel'],[3,'.ink-panel'],[4,'.filler-panel']]){
    const target=(await stops())[step];await evaluate('window.scrollTo(0,'+target+')');
    await until('!document.querySelector('+JSON.stringify(panel)+').inert');
    const bounds=await evaluate('('+(function(panel){const p=document.querySelector(panel),tracks=[...p.querySelectorAll('.picker-track')],a=document.querySelector('.actions').getBoundingClientRect(),q=document.querySelector('.question').getBoundingClientRect();return {top:tracks[0].getBoundingClientRect().top,bottom:Math.max(...Array.from(p.children).map(e=>e.getBoundingClientRect().bottom)),footer:a.top,question:q.bottom,overflow:document.documentElement.scrollWidth>innerWidth}}).toString()+')('+JSON.stringify(panel)+')');
    assert.ok(!bounds.overflow&&bounds.top>=bounds.question-1&&bounds.bottom<=bounds.footer+1,JSON.stringify({w,h,panel,bounds}));
   }
   console.log('PASS layout '+w+'x'+h);
  }
  // A real horizontal touch gesture in the lower picker must not move the vertical stage.
  await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});
  await send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:1});
  await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'no-preference'}]});
  await until('document.querySelector(".ink-options").dataset.looping==="true"');
  await evaluate('window.scrollTo(0,'+(await stops())[3]+')');
  await stage('numerals','.ink-panel');
  const stageY=await evaluate('scrollY');
  const before=await evaluate('window.preview.ink');
  const touch=await evaluate('(()=>{const r=document.querySelector(".ink-options").getBoundingClientRect();return {x:r.x+r.width*.76,y:r.y+r.height/2,dx:85}})()');
  await send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:touch.x,y:touch.y}]});
  for(let i=1;i<=12;i++){
   await send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:touch.x-touch.dx*i/12,y:touch.y}]});
   await delay(42);
  }
  await send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  await until('window.preview.ink!=='+JSON.stringify(before));
  await delay(500);
  assert.equal(await evaluate('scrollY'),stageY);
  const ink=await evaluate('window.preview.ink');
  await centered('.ink-options','ink-'+ink);
  console.log('PASS mobile horizontal touch without vertical movement');
  await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
  await evaluate('window.scrollTo(0,0)');
  await stage('color','.scene');
  await until('window.preview.scrollState.transition===0');
  const tapPoint=await until('(()=>{const ds=window.preview.dice.filter(d=>d.object?.visible);const target=ds.filter(d=>d.lastPose.screenRadius>.035&&ds.every(other=>other===d||other.lastPose.z<=d.lastPose.z||Math.hypot(other.lastPose.screenX-d.lastPose.screenX,other.lastPose.screenY-d.lastPose.screenY)>other.lastPose.screenRadius+.015)).sort((a,b)=>b.lastPose.z-a.lastPose.z)[1];if(!target)return null;const p=target.lastPose,r=document.querySelector(".scene canvas").getBoundingClientRect();return {shape:target.shape,x:r.x+r.width*(.5+p.screenX/1.12),y:r.y+r.height*(.5+p.screenY/1.12)}})()');
  const {shape:tapDie,...tapXY}=tapPoint;
  await send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[tapXY]});
  await send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  await until('document.querySelector(".screen").dataset.colorFocusDie==='+JSON.stringify(tapDie)+'&&'+atFront(tapDie));
  console.log('PASS mobile Color tap with reduced motion');
  const debugUrl=new URL(base);debugUrl.searchParams.set('debug','1');debugUrl.hash='';
  await send('Page.navigate',{url:debugUrl.href});
  await until('location.search.includes("debug=1")&&window.preview&&document.documentElement.dataset.modelsLoaded==="8"');
  assert.equal(await evaluate('document.querySelector(".trajectory-controls").hidden'),false);
  await evaluate('document.querySelector("[data-path=trefoil]").click()');
  await until('document.documentElement.dataset.activeTrajectory==="trefoil"');
  assert.deepEqual(errors,[]);
  console.log('PASS explicit debug path picker');
  console.log('PASS vertical wheel, Shift+wheel, native horizontal wheel, drag, fractional endpoint, click; '+await evaluate('navigator.userAgent'));
 }finally{
  socket?.close();browser.kill();await delay(400);
  try{rmSync(profile,{recursive:true,force:true})}catch{}
 }
});
