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

test('constructor input works at fractional desktop snap positions', {timeout:90000}, async()=>{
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
  await until('window.preview.selected[0]==="red"');
  await wheel('.colors',0,120,8);await until('window.preview.selected[0]==="blue"');
  await wheel('.scene',0,120);await stage('shape','.shape-scroll');
  await wheel('.shape-scroll',0,120,8);await until('window.preview.scrollState.turn===Math.PI');
  await wheel('.shape-scroll',-120,0);await until('window.preview.scrollState.turn===0');
  await delay(400);
  const drag=await evaluate('(()=>{const r=document.querySelector(".shape-scroll").getBoundingClientRect();return {x:r.x+r.width*.9,y:r.y+r.height/2,dx:r.width*.8}})()');
  await send('Input.dispatchMouseEvent',{type:'mousePressed',x:drag.x,y:drag.y,button:'left',buttons:1,clickCount:1});
  for(let i=1;i<=8;i++){await send('Input.dispatchMouseEvent',{type:'mouseMoved',x:drag.x-drag.dx*i/8,y:drag.y,button:'left',buttons:1});await delay(35)}
  await send('Input.dispatchMouseEvent',{type:'mouseReleased',x:drag.x-drag.dx,y:drag.y,button:'left',buttons:0,clickCount:1});
  await until('window.preview.scrollState.turn===Math.PI');
  await wheel('.shape-scroll',0,120);
await stage('numerals','.font-scroll');
  await wheel('.font-scroll',0,120,8);await until('window.preview.font==="avqest"&&document.documentElement.dataset.loadedFont==="avqest"');
  await wheel('.font-scroll',0,120);await stage('filler','.filler-panel');
  await wheel('.filler-options',0,120,8);
  await until('window.preview.filler==="glow"&&(()=>{const e=document.querySelector(".filler-options"),b=e.querySelector("[data-filler=glow]");return Math.abs(b.offsetLeft+b.offsetWidth/2-e.clientWidth/2-e.scrollLeft)<2})()');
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
  const point=await evaluate('(()=>{const r=document.querySelector(".scene canvas").getBoundingClientRect(),p=window.preview.dice[1].lastPose;return {x:r.x+r.width*(.5+p.screenX/1.12),y:r.y+r.height*(.5+p.screenY/1.12)}})()');
  await send('Input.dispatchMouseEvent',{type:'mousePressed',...point,button:'left',buttons:1,clickCount:1});
  await send('Input.dispatchMouseEvent',{type:'mouseReleased',...point,button:'left',buttons:0,clickCount:1});
  await until('window.preview.focusIndex===1');
  assert.equal(await evaluate('window.preview.dice[1].object.position.z'),1.3);
  assert.equal(await evaluate('document.querySelectorAll(".scene canvas").length'),1);
  assert.deepEqual(errors,[]);
  console.log('PASS vertical wheel, Shift+wheel, native horizontal wheel, drag, fractional endpoint, click; '+await evaluate('navigator.userAgent'));
 }finally{
  socket?.close();browser.kill();await delay(400);
  try{rmSync(profile,{recursive:true,force:true})}catch{}
 }
});
