import * as THREE from "three";
import { PATHS, DEFAULT_PATH, createDiceMotion, constructorScrollAt, createStageMotion, pickerFocusScale, createInspectTap, inspectNeighbor, constructorFocusProgress, constructorDiePose, numeralOrbitPose, numeralStagePose, fillerStagePose, scrollProgressAt, horizontalWheelDelta, CAMERA_DISTANCE, CAMERA_HALF_SPAN, facePreviewOrder, facePreviewAt, numeralSwapPose, blendDicePose } from "@/lib/diceMotion";
import { bodyColors, availableBodyColors, numeralColors, numeralFonts, availableFillers as fillers, cloneSet, fillerPreviewImage, getDiceShapes, getEngravedSetModel } from "@/lib/setPrototype";
import { cubeOutlinePaths } from "@/lib/cubeOutline";
import { sceneCopy } from "@/content/constructor";
import { HDRLoader } from "three/addons/loaders/HDRLoader.js";
import { loadCastDie } from "@/lib/castDice";
import { colorRimLight } from "@/lib/rimLight";
import { createDicePostprocessing, mountRenderControls } from "@/lib/dicePostprocessing";
import { createStudioEnvironment, TWIN_STRIPS } from "@/lib/studioEnvironment";
import { frameSetModel } from "@/lib/setPreview";
import { gsap } from 'gsap';
/**
 * The existing scene and its imperative pointer/scroll animations are mounted
 * inside a React-owned DOM subtree. The caller owns configuration and storage.
 * @param {HTMLElement} host
 * @param {string} assetBase
 * @param {() => import('@/lib/setPrototype').SetConfiguration} getConfiguration
 * @param {number} initialStage
 * @param {(config: import('@/lib/setPrototype').SetConfiguration, stage: number) => void} onState
 * @param {(diceType: import('@/lib/catalog').DiceType | null, mediaFirst: boolean) => void} onInspect
 */
import { createAtmosphereClock } from "@/lib/grainient";
export function mountConstructor(host, assetBase, getConfiguration, initialStage, onState, onInspect) {
 const abort=new AbortController(),onDispose=[],observers=new Set(),frames=new Set(),timers=new Set(),timelines=new Set();
 const rendererControls={};
 let disposed=false;
 host.style.setProperty('--constructor-height',host.clientHeight+'px');
 const listen=(target,type,listener,options)=>target.addEventListener(type,listener,{...(typeof options==='boolean'?{capture:options}:options),signal:abort.signal});
 const observeResize=callback=>{const observer=new ResizeObserver(callback);observers.add(observer);return observer};
 const nextFrame=callback=>{const id=requestAnimationFrame(time=>{frames.delete(id);if(!disposed)callback(time)});frames.add(id);return id};
 const cancelFrame=id=>{cancelAnimationFrame(id);frames.delete(id)};
 const later=(callback,delay)=>{const id=setTimeout(()=>{timers.delete(id);if(!disposed)callback()},delay);timers.add(id);return id};
 const clearLater=id=>{clearTimeout(id);timers.delete(id)};
 function disposeRendering(){
  for(const cleanup of onDispose.splice(0).reverse()){
   try{cleanup()}catch(error){console.warn('Constructor scene cleanup',error)}
  }
 }
 function dispose(){
  if(disposed)return;disposed=true;abort.abort();
  for(const id of frames)cancelAnimationFrame(id);for(const id of timers)clearTimeout(id);
  for(const observer of observers)observer.disconnect();
  for(const timeline of timelines)timeline.kill();
  gsap.killTweensOf(host.querySelectorAll('*'));
  const dialog=host.querySelector('.font-inspect');if(dialog?.open)dialog.close();
  disposeRendering();
  for(const element of host.querySelectorAll(".star-stack > .blur-band,.scene > .die,.picker-current,.picker-strip,.font-scroll > span,.trajectory-controls > button"))element.remove();
  delete host.constructorDiagnostics;
  for(const key of Object.keys(host.dataset))delete host.dataset[key];
 }
 try {
const allPalette=bodyColors.map(c=>[c.id,c.name,c.previewSwatch,c.shell,c.thumbnail]);
const palette=allPalette.filter(c=>availableBodyColors.some(color=>color.id===c[0]));
const screen=host.querySelector('.screen'),sceneEl=host.querySelector('.scene');
let initialized=false,lastPublishedConfig,lastPublishedStage=-1,legacyFiller=null;
const sourcePath="M169.888 67.5L175.908 148.258L219.846 79.4698L186.569 153.697L258.359 112.637L193.409 163.329L276.604 159.404L194.86 174.947L270.402 209.056L190.59 185.891L241.174 250.219L181.578 193.652L195.615 273.463L169.888 196.453L144.162 273.463L158.198 193.652L98.6025 250.219L149.186 185.891L69.3739 209.056L144.917 174.947L63.172 159.404L146.368 163.329L81.4174 112.637L153.207 153.697L119.93 79.4698L163.868 148.258Z";
const coords=[...sourcePath.matchAll(/[ML](-?[\d.]+)\s+(-?[\d.]+)/g)].map(m=>[(Number(m[1])-62.388)/215*100,(Number(m[2])-67.5)/209*100]);
screen.style.setProperty('--star-shape','polygon('+coords.map(([x,y])=>x.toFixed(5)+'% '+y.toFixed(5)+'%').join(',')+')');
function progressiveStar(container,top){
 const levels=10;
 // Figma SVG reports stdDeviation=0 and omits the progressive endpoints.
 // The following two endpoint radii are calibrated preview values, not exported measurements.
 const startBlur=3.0,endBlur=12.0;
 const positions=Array.from({length:levels},(_,i)=>top-3+47.22*i/(levels-1));
 for(let i=0;i<levels;i++){
  const band=document.createElement('div');band.className='blur-band';
  const position=positions[i];
  const stops=[i===0?'black 0%':'transparent '+positions[i-1]+'%','black '+position+'%',i===levels-1?'black 100%':'transparent '+positions[i+1]+'%'];
  band.style.setProperty('--band-mask','linear-gradient(to bottom,'+stops.join(',')+')');
  band.style.setProperty('--band-blur',(startBlur+(endBlur-startBlur)*i/(levels-1))+'cqw');
  const source=document.createElement('div'),art=document.createElement('div');source.className='star-source';art.className='star-art';source.append(art);band.append(source);container.append(band);
 }
}
progressiveStar(host.querySelector('.upper'),13.31);
progressiveStar(host.querySelector('.lower'),24.75);
const slots=[
 {shape:'d4',model:'d4-1',shapeModel:'d4-1',label:'D4',variant:'crystal'},
 {shape:'d6',model:'d6-1',label:'D6'},
 {shape:'d8',model:'d8',label:'D8'},
 {shape:'d12',model:'d12',label:'D12'},
 {shape:'d10',model:'d10',label:'D10'},
 {shape:'d20',model:'d20',label:'D20'},
 {shape:'d%',model:'d00',label:'D%'},
 {shape:'d4',model:'d4-3',shapeModel:'d4-3',label:'D4 Pyramid',variant:'pyramid'}
];
const dice=slots.map(die=>({...die}));
let focusIndex=5,activeFont='nova-flat',activeInk='gold';
const orbitSlots=[0,1,2,3,4,-1,5];
const fonts=numeralFonts.map(({id,name})=>[id,name]);
function chooseFocus(index){
 if(index===7)index=0;
 if(index===focusIndex||index<0||index>=7)return;
 rendererControls.beginNumeralChange?.(index);
 orbitSlots[focusIndex]=orbitSlots[index];orbitSlots[index]=-1;focusIndex=index;
 screen.dataset.focusDie=dice[index].shape;
 rendererControls.updateConstructor?.();
}
let path=DEFAULT_PATH,scrollState=constructorScrollAt(0);
const fallbackFlow=createDiceMotion(path,x=>x);
function refreshFallback(){
 const offset=fallbackFlow.focusOffset(0)*constructorFocusProgress(scrollState);
 dice.forEach((die,i)=>{
 const slot=i===7?0:i;
 const pose=constructorDiePose(fallbackFlow.sample(slot,offset).pose,i,scrollState);
 const review=numeralStagePose(pose,i,scrollState,numeralOrbitPose(orbitSlots[slot],0));
 const group=fallbackFlow.sample(slot,fallbackFlow.focusOffset(focusIndex)).pose;
 setFallback(die,fillerStagePose(review,group,i,scrollState));
 });
}
const pathControls=host.querySelector('.trajectory-controls');
const debugPaths=new URLSearchParams(location.search).get('debug')==='1';
pathControls.hidden=!debugPaths;
function setFallback(die,pose){
 die.lastPose=pose;
 die.el.style.left=(50+100*pose.screenX)+'%';
 die.el.style.top=(50+100*pose.screenY)+'%';
 die.el.style.setProperty('--size',(200*pose.screenRadius)+'%');
 die.el.hidden=pose.visible===false;
}
function reflectPath(id){
 path=id;host.dataset.trajectory=id;
 for(const button of pathControls.children)button.setAttribute('aria-pressed',String(button.dataset.path===id));
}
function setPath(id){
 if(!PATHS.some(p=>p.id===id))return;
 reflectPath(id);
 if(rendererControls.updatePath)rendererControls.updatePath();
 else {fallbackFlow.request(path,true);refreshFallback()}
}
for(const {id,label} of PATHS){
 const button=document.createElement('button');button.type='button';button.dataset.path=id;button.textContent=label;listen(button,'click',()=>setPath(id));pathControls.append(button);
}
let selected=palette.find(item=>item[0]==='red');
for(const die of dice){
 const el=document.createElement('div');el.className='die';el.dataset.die=die.label;if(die.variant)el.dataset.variant=die.variant;
 const img=new Image();img.alt=die.label;
 const loader=document.createElement('div');loader.className='dice-loader';loader.dataset.active='true';loader.setAttribute('aria-hidden','true');
 const content=document.createElement('div');content.className='dice-loader-content';
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
 for(const [name,value] of Object.entries({viewBox:'0 0 48 48',width:'45',height:'48',fill:'none',stroke:'currentColor','stroke-width':'1.3','stroke-linejoin':'round','aria-hidden':'true'}))svg.setAttribute(name,value);
 for(const d of cubeOutlinePaths){const p=document.createElementNS('http://www.w3.org/2000/svg','path');p.setAttribute('d',d);svg.append(p)}
 content.append(svg);loader.append(content);
 el.dataset.loadState='loading';el.append(img,loader);sceneEl.append(el);die.el=el;die.img=img;die.loader=loader;
}
function setDieState(die,state){
 if(die.el.dataset.loadState===state)return;
 if(state==='ready'&&die.el.dataset.loadState==='loading')die.loaderFadeUntil=performance.now()+280;
 die.el.dataset.loadState=state;die.loader.dataset.active=String(state==='loading');
 const busy=dice.some(d=>d.el.dataset.loadState==='loading');
 sceneEl.setAttribute('aria-busy',String(busy));
 if(!busy)clearLater(loaderTimeout);
}
const loaderTimeout=later(()=>{for(const die of dice)if(die.el.dataset.loadState==='loading')setDieState(die,'fallback')},15000);
setPath(path);
const scroller=host.querySelector('.colors'),paletteMotion=matchMedia('(prefers-reduced-motion: reduce)');
let visualScroll=0,scrollTarget=0,scrollRaf=0,scrollLast=0,horizontal=0,shapeDrag=null;
const sceneMotion=createStageMotion(0);
let canvasClock=false,scenePaused=false,sceneRate=1,sceneStep=0;
let inspectPhase='group',inspectIndex=null,inspectStage=0,inspectWheelUntil=0,fallbackInspection=false;
screen.dataset.inspect=inspectPhase;
const sceneReady=()=>!sceneMotion.moving&&!scenePaused&&sceneMotion.progress===Math.round(visualScroll);
const grabActive=()=>screen.dataset.grab==='true';
const groupReady=()=>sceneReady()&&(visualScroll===0||visualScroll===4)&&inspectPhase==='group'&&!grabActive();
const grabReady=()=>sceneReady()&&inspectPhase==='group'&&!grabActive()&&[0,1,4].includes(visualScroll)&&(visualScroll!==1||Math.abs(horizontal-Math.round(horizontal))<.002)&&rendererControls.canInspect?.();
let inspectTap=createInspectTap();

const inspectHeading=host.querySelector('.inspect-heading'),inspectInfo=host.querySelector('.inspect-info');
function notifyInspection(){
 const active=inspectPhase!=='group'&&inspectIndex!==null;
 const mediaFirst=active&&(fallbackInspection||paletteMotion.matches);
 screen.dataset.inspectMedia=String(mediaFirst);
 onInspect(active?dice[inspectIndex].shape:null,mediaFirst);
}
function fallbackInspect(){
 if(inspectPhase==='group')return;
 if(inspectPhase==='exiting'){inspectFinished('group');return}
 fallbackInspection=true;showInspect(inspectIndex,'inspect');
}
function showInspect(index,phase){
 inspectIndex=index;inspectPhase=phase;screen.dataset.inspect=phase;
 const active=phase!=='group';inspectHeading.hidden=inspectInfo.hidden=!active;
 inspectInfo.inert=phase!=='inspect';
 gsap.killTweensOf(inspectInfo);
 if(phase==='inspect'&&!paletteMotion.matches&&!fallbackInspection)gsap.fromTo(inspectInfo,{opacity:0},{opacity:1,duration:.35,ease:'sine.out'});
 else gsap.set(inspectInfo,{opacity:phase==='inspect'?1:0});
 notifyInspection();
 reflectControls(visualScroll);
}
function openInspect(index){
 if(index==null||(!groupReady()&&inspectPhase==='group')||inspectPhase==='exiting')return;
 if(inspectPhase==='group')inspectStage=visualScroll;
 const slot=index===7?0:index;
 if(inspectPhase!=='group'&&inspectIndex===slot)return;
 if(fallbackInspection||!rendererControls.canInspect?.()){
  fallbackInspection=true;showInspect(slot,'inspect');return;
 }
 showInspect(slot,'entering');
 rendererControls.beginInspect(slot);
}
function closeInspect(){
 if(inspectPhase==='group'||inspectPhase==='exiting')return;
 inspectWheelUntil=performance.now()+280;
 if(fallbackInspection){inspectFinished('group');return}
 showInspect(inspectIndex,'exiting');
 rendererControls.endInspect?.();
}
function stepInspect(direction){
 if(inspectIndex===null||inspectPhase==='exiting'||inspectPhase==='group')return;
 openInspect(inspectNeighbor(inspectIndex,direction));
}
function inspectFinished(phase){
 if(phase==='group')fallbackInspection=false;
 showInspect(phase==='group'?null:inspectIndex,phase);
 if(phase==='group')sceneEl.focus({preventScroll:true});
}
// One picker, two axes. Match the available-space layout, not the input device.
const widePickers=matchMedia('(min-width:40rem) and (min-height:34rem)');
// The five pickers share the original palette's scroll-driven focus and loop.
function createPicker(root,items,{kind,initial=0,content,onSelect,active,uniqueCycle=false,onActivate,emptyLabel=sceneCopy.chooseColor}){
 let index=initial,looping=false,drag=null,frame=0,timer=0,extent=0,suppressClick=false,unselectedGesture=false,nativeTouch=false;
 let focusItems=[];
 const gallery=kind==='shape'?null:kind==='font'?'font':'round';
 const current=gallery?document.createElement('p'):null;
 if(current){current.className='picker-current';current.setAttribute('aria-hidden','true');root.dataset.gallery=gallery;root.before(current)}
 const tokens=()=>Array.from(root.querySelectorAll('.picker-item'));
 const middle=i=>root.querySelector('[data-copy="1"] [data-index="'+i+'"]');
 const vertical=()=>widePickers.matches;
 const tiled=()=>kind==='filler'&&vertical();
 const viewport=()=>vertical()?root.clientHeight:root.clientWidth;
 const offset=b=>vertical()?b.offsetTop:b.offsetLeft;
 const size=b=>vertical()?b.offsetHeight:b.offsetWidth;
 const scroll=()=>vertical()?root.scrollTop:root.scrollLeft;
 const position=b=>offset(b)+size(b)/2-viewport()/2;
 const nearest=()=>{const x=scroll();return tokens().reduce((best,b)=>!best||Math.abs(position(b)-x)<Math.abs(position(best)-x)?b:best,null)};
 function focus(){
  if(tiled())return;
  const center=scroll()+viewport()/2,w=viewport(),wide=vertical();
  // Read geometry before writing; one scroll-driven focus owns both axes.
  const values=focusItems.map(({item,face})=>{
   const distance=offset(item)+size(item)/2-center;
   const d=Math.min(1,Math.abs(distance)/Math.max(1,w/2));
   const slotDistance=Math.abs(distance)/Math.max(1,size(item));
   const round=!wide&&gallery==='round'&&!paletteMotion.matches;
   const scale=round?1.2-.38*Math.min(1,slotDistance)-.08*Math.min(1,Math.max(0,slotDistance-1)):pickerFocusScale(distance,wide?size(item)*2:(w+size(face))/2,paletteMotion.matches);
   return {scale,lift:round?.09*Math.min(1,slotDistance):0,crowd:round?-Math.sign(distance)*size(item)*.20*Math.min(1,Math.max(0,slotDistance-1)):0,depth:wide?Math.round(scale*100):gallery?Math.round(scale*100-d):0,arc:wide&&!paletteMotion.matches?Math.min(32,root.clientWidth*.08)*d*d:0,emphasis:wide?1-.58*d:1,labelScale:wide&&!paletteMotion.matches?1.12-.22*d:1};
  });
  focusItems.forEach(({item,set},i)=>{
   const v=values[i];set(v.scale);
   item.style.setProperty('--picker-arc',v.arc+'px');
   item.style.setProperty('--picker-depth',v.depth);
   item.style.setProperty('--picker-lift',v.lift);
   item.style.setProperty('--picker-crowd',v.crowd+'px');
   item.style.setProperty('--picker-emphasis',v.emphasis);
   item.style.setProperty('--picker-label-scale',v.labelScale);
  });
 }
 function mark(){
  for(const b of tokens()){
   const selected=Number(b.dataset.index)===index;
   b.dataset.selected=String(selected);
   if(b.closest('[data-copy="1"]'))b.setAttribute('aria-selected',String(selected));
  }
  if(current)current.textContent=items[index]?.name??emptyLabel;
  if(index>=0)root.setAttribute('aria-activedescendant',kind+'-'+items[index].id);
  else root.removeAttribute('aria-activedescendant');
 }
 function commit(i,notify=true){
  if(i===index)return;
  index=i;unselectedGesture=false;mark();if(notify&&i>=0)onSelect(items[i],i);
 }
 function center(b,animate=false){
  if(!b)return;
  if(tiled()){commit(Number(b.dataset.index));return}
  const smooth=animate&&!paletteMotion.matches;
  root.scrollTo({[vertical()?'top':'left']:position(b),behavior:smooth?'smooth':'instant'});
  if(!smooth)focus(); // Rebase geometry and scale atomically at the loop seam.
 }
 function update(){
  frame=0;focus();
  if(tiled())return;
  if(!active()||(uniqueCycle&&drag)||(index<0&&!unselectedGesture))return;
  const b=nearest();if(b)commit(Number(b.dataset.index));
 }
 function settle(){
  clearLater(timer);
  if(tiled())return;
  if(drag||nativeTouch||!active())return;
  update();
  if(index<0)return;
  const b=nearest();if(!b)return;
  if(looping&&b.closest('[data-copy]').dataset.copy!=='1')center(middle(index));
  else if(Math.abs(position(b)-scroll())>2)center(b);
 }
 function sync(i){
  if(i===index)return;
  commit(i,false);center(middle(i));
 }
 function recenter(){center(middle(index))}
 function go(i,animate=true){
  i=looping?((i%items.length)+items.length)%items.length:Math.max(0,Math.min(items.length-1,i));
  if(index<0)commit(i);
  const b=nearest(),all=tokens();
  // Choose closest physical copy of the requested logical item.
  const target=all.filter(t=>Number(t.dataset.index)===i).reduce((best,t)=>!best||Math.abs(position(t)-scroll())<Math.abs(position(best)-scroll())?t:best,null);
  center(target??b,animate);
  if(!animate||paletteMotion.matches){commit(i);settle()}
 }
 function step(dir){
  if(!active())return;
  if(tiled()){go(index+dir,false);return}
  if(index<0){go(Number(nearest()?.dataset.index??0)+dir);return}
  if(uniqueCycle){go(index+dir);return}
  const b=nearest(),all=tokens();
  const adjacent=all[all.indexOf(b)+dir];
  if(adjacent){center(adjacent,true);if(paletteMotion.matches){update();settle()}}
  else go(index+dir);
 }
 function rebuild(){
  nativeTouch=false;clearLater(timer);cancelFrame(frame);frame=0;
  looping=!tiled()&&(uniqueCycle||!paletteMotion.matches);root.dataset.looping=String(looping);
  if(kind==='filler'){
   root.dataset.layout=tiled()?'grid':'carousel';screen.dataset.fillerLayout=root.dataset.layout;
   root.setAttribute('aria-label',tiled()?sceneCopy.fillerPicker.split(',')[0]:sceneCopy.fillerPicker);
  }
  const fragment=document.createDocumentFragment();
  for(const copy of looping&&!uniqueCycle?[0,1,2]:[1]){
   const strip=document.createElement('div');strip.className='picker-strip';strip.dataset.copy=String(copy);
   if(copy!==1)strip.setAttribute('aria-hidden','true');else strip.setAttribute('role','presentation');
   items.forEach((item,i)=>{
    const b=document.createElement('div');b.className='picker-item '+kind+'-option';
    b.dataset.index=String(i);b.dataset[kind]=item.id;
    if(copy===1){b.id=kind+'-'+item.id;b.setAttribute('role','option');b.setAttribute('aria-label',item.name)}
    content(b,item);strip.append(b);
   });
   fragment.append(strip);
  }
  root.replaceChildren(fragment);
  focusItems=tokens().map(item=>{const face=item.firstElementChild;return {item,face,set:gsap.quickSetter(face,'--picker-scale')}});
  if(tiled())root.removeAttribute('aria-orientation');else root.setAttribute('aria-orientation',vertical()?'vertical':'horizontal');
  mark();recenter();extent=viewport();
 }
 listen(root,'scroll',()=>{if(!frame)frame=nextFrame(update);clearLater(timer);timer=later(settle,180)},{passive:true});
 listen(root,'scrollend',settle);
 // Native scrolling may report scrollend between slow touch moves. Never
 // recenter a picker while the finger is still on the scrolling surface.
 if(!uniqueCycle){
  listen(root,'touchstart',()=>{nativeTouch=true;clearLater(timer)},{passive:true});
  for(const name of ['touchend','touchcancel'])listen(root,name,event=>{
   if(event.targetTouches.length)return;
   nativeTouch=false;clearLater(timer);timer=later(settle,180);
  },{passive:true});
 }
 listen(root,'keydown',event=>{
  if(tiled()&&active()&&['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Home','End'].includes(event.key)){
   event.preventDefault();
   const next=event.key==='Home'?0:event.key==='End'?items.length-1:event.key==='ArrowUp'?index-2:event.key==='ArrowDown'?index+2:event.key==='ArrowLeft'?(index%2?index-1:index):(index%2?index:index+1);
   if(next>=0&&next<items.length)go(next,false);
   return;
  }
  if(active()&&index>=0&&(event.key==='Enter'||event.key===' ')&&onActivate?.(items[index])){event.preventDefault();return}
  if(!active()||![...(vertical()?['ArrowUp','ArrowDown']:['ArrowLeft','ArrowRight']),'Home','End'].includes(event.key))return;
  event.preventDefault();
  if(event.key==='Home'||event.key==='End')go(event.key==='Home'?0:items.length-1);
  else step(event.key==='ArrowRight'||event.key==='ArrowDown'?1:-1);
 });
 listen(root,'click',event=>{
  const b=event.target.closest('.picker-item');
  if(b&&!suppressClick&&active()){if(index<0)commit(Number(b.dataset.index));if(Number(b.dataset.index)===index&&onActivate?.(items[index]))return;center(b,true)}
 });
 listen(root,'pointerdown',event=>{
  if(tiled())return;
  if(index<0&&event.isPrimary&&event.button===0&&active())unselectedGesture=true;
  if((event.pointerType==='mouse'||(uniqueCycle&&event.pointerType==='touch'))&&event.isPrimary&&event.button===0&&active()){
   suppressClick=false;drag={id:event.pointerId,start:vertical()?event.clientY:event.clientX,cross:vertical()?event.clientX:event.clientY,offset:scroll(),index,moved:false};
  }
 });
 listen(root,'pointermove',event=>{
  if(!drag||drag.id!==event.pointerId)return;
  if(event.pointerType==='mouse'&&!(event.buttons&1)){finish(event);return}
  const delta=(vertical()?event.clientY:event.clientX)-drag.start;if(!drag.moved&&Math.abs(delta)<5)return;
  if(uniqueCycle&&!drag.moved&&event.pointerType==='touch'&&Math.abs((vertical()?event.clientX:event.clientY)-drag.cross)>Math.abs(delta))return;
  if(!drag.moved){drag.moved=true;suppressClick=true;root.classList.add('is-dragging');root.setPointerCapture(event.pointerId)}
  event.preventDefault();root[vertical()?'scrollTop':'scrollLeft']=drag.offset-delta;
 });
 function finish(event){
  if(!drag||drag.id!==event.pointerId)return;
  if(event.type==='lostpointercapture'&&event.target!==root)return;
  const ended=drag,moved=drag.moved;drag=null;root.classList.remove('is-dragging');
  if(root.hasPointerCapture(event.pointerId))root.releasePointerCapture(event.pointerId);
  if(moved){
   if(uniqueCycle){const delta=(vertical()?event.clientY:event.clientX)-ended.start;go(event.type==='pointerup'&&Math.abs(delta)>36?ended.index+(delta<0?1:-1):ended.index)}
   else center(nearest(),true);
   later(()=>{suppressClick=false},0)
  }
 }
 for(const name of ['pointerup','pointercancel','lostpointercapture'])listen(root,name,finish);
 listen(paletteMotion,'change',rebuild);
 listen(widePickers,'change',()=>{
  nativeTouch=false;clearLater(timer);cancelFrame(frame);frame=0;
  if(drag){const id=drag.id;drag=null;root.classList.remove('is-dragging');if(root.hasPointerCapture(id))root.releasePointerCapture(id)}
  if(kind==='filler'){root.scrollTop=0;root.scrollLeft=0;rebuild();return}
  root.setAttribute('aria-orientation',vertical()?'vertical':'horizontal');
  root[vertical()?'scrollLeft':'scrollTop']=0;
  extent=viewport();recenter();
 });
 observeResize(()=>{if(viewport()!==extent){extent=viewport();recenter()}}).observe(root);
 rebuild();
 return {sync,recenter,step,go,get index(){return index}};
}
function face(b,cls='',text=''){
 const e=document.createElement('span');e.className='picker-face '+cls;e.setAttribute('aria-hidden','true');e.textContent=text;b.append(e);return e;
}
function swatch(b,item){b.classList.add('color-token');b.style.setProperty('--swatch',item.swatch);face(b);label(b,item.name,'swatch-label')}
function label(b,name,cls=''){
 const e=document.createElement('span');e.className='picker-label '+cls;e.textContent=name;b.append(e);return e;
}
let colorPicker;
function selectColor(item){
 selected=item;screen.dataset.body=item[0];host.dataset.setColor=item[0];
 colorPicker?.sync(palette.indexOf(item));
 for(const die of dice)die.img.src=assetBase+'/models/set-prototype/'+die.model+'-'+item[4]+'.webp';
 rendererControls.updateCastColor?.(item[3]);updateStyle({bodyColor:item[0]});
}
colorPicker=createPicker(scroller,palette.map(item=>({id:item[0],name:item[1],swatch:item[2],item})),{
 kind:'color',initial:palette.indexOf(selected),active:()=>visualScroll===0,
 content:swatch,
 onSelect(entry){selectColor(entry.item)}
});
selectColor(selected);
const colorPanel=host.querySelector('.color-panel:not(.shape-panel):not(.font-panel):not(.ink-panel):not(.filler-panel)'),shapePanel=host.querySelector('.shape-panel'),fontPanel=host.querySelector('.font-panel'),inkPanel=host.querySelector('.ink-panel'),fillerPanel=host.querySelector('.filler-panel');
const shapeOptions=host.querySelector('.shape-options');
const shapePagination=host.querySelector('.shape-pagination');
const shapePageButtons=[...shapePagination.querySelectorAll('button')];
function reflectShapePagination(){
 shapePagination.hidden=visualScroll!==1||!sceneReady()||inspectPhase!=='group'||grabActive();
 const selected=Math.round(horizontal);
 for(const [i,button] of shapePageButtons.entries())button.setAttribute('aria-pressed',String(i===selected));
}
listen(shapePagination,'click',event=>{
 const button=event.target.closest('[data-form-index]');
 if(button&&!shapePagination.hidden)selectShape(Number(button.dataset.formIndex));
});
const shapeScroll=host.querySelector('.shape-scroll:not(.font-scroll)'),fontScroll=host.querySelector('.font-scroll');
const fontOptions=host.querySelector('.font-options'),inkOptions=host.querySelector('.ink-options');
let fontIndex=0,shapeTarget=null;
const shapeItems=[
 {id:'crystal',name:sceneCopy.crystalLabel,icon:'d4-crystal.png'},
 {id:'pyramid',name:sceneCopy.pyramidLabel,icon:'d4.png'}
];
const shapePicker=createPicker(shapeOptions,shapeItems,{
 kind:'shape',uniqueCycle:true,active:()=>visualScroll===1,
 content(b,item){
  const row=face(b,'shape-choice');
  const icon=document.createElement('img');icon.className='shape-choice-icon';icon.src=assetBase+'/shape-thumbnails/soft-monochrome/'+item.icon;
  icon.alt='';icon.width=256;icon.height=256;icon.draggable=false;
  const name=document.createElement('span');name.textContent=item.name;
  row.append(icon,name);
 },
 onSelect(item,i){selectShape(i,false,true)}
});
const fontRange=()=>Math.max(1,fontScroll.scrollWidth-fontScroll.clientWidth);
function chooseFont(index,scroll=true){
 index=Math.max(0,Math.min(fonts.length-1,index));
 if(index!==fontIndex){
  fontIndex=index;activeFont=fonts[index][0];screen.dataset.font=activeFont;
  rendererControls.updateFont?.(activeFont);
 }
 fontPicker.sync(index);
 if(scroll)fontScroll.scrollTo({left:fontRange()*index/(fonts.length-1),behavior:'instant'});
 updateStyle({numeralFont:activeFont});
}
for(const [id] of fonts){
 const span=document.createElement('span');span.setAttribute('aria-hidden','true');fontScroll.append(span);
}
const fontPicker=createPicker(fontOptions,fonts.map(([id,name])=>({id,name})),{
 kind:'font',active:()=>visualScroll===2,onActivate:openFontInspect,
 content(b,item){face(b,'font-sample').style.backgroundImage='url('+assetBase+'/numerals/'+item.id+'.webp)';label(b,item.name)},
 onSelect(item,i){chooseFont(i)}
});
const inkPicker=createPicker(inkOptions,numeralColors.map(item=>({...item,swatch:item.paint})),{
 kind:'ink',active:()=>visualScroll===3,
 content:swatch,
 onSelect(item){activeInk=item.id;host.dataset.setInk=activeInk;rendererControls.updateInk?.(activeInk);updateStyle({numeralColor:activeInk})}
});
listen(fontScroll,'scroll',()=>{if(visualScroll===2)chooseFont(Math.round(fontScroll.scrollLeft/fontRange()*(fonts.length-1)),false)},{passive:true});
listen(fontScroll,'keydown',event=>{
 if(visualScroll!==2||!['ArrowLeft','ArrowRight','Home','End'].includes(event.key))return;event.preventDefault();
 chooseFont(event.key==='Home'?0:event.key==='End'?fonts.length-1:fontIndex+(event.key==='ArrowRight'?1:-1));
});
observeResize(()=>fontScroll.scrollTo({left:fontRange()*fontIndex/(fonts.length-1),behavior:'instant'})).observe(fontScroll);
const fontInspect=host.querySelector('.font-inspect');
function openFontInspect(){
 if(!widePickers.matches||visualScroll!==2||!sceneReady()||inspectPhase!=='group'||grabActive()||fontInspect.open)return false;
 fontInspect.querySelector('h2').textContent=fonts[fontIndex][1];
 fontInspect.querySelector('img').src=assetBase+'/numerals/'+activeFont+'.webp';
 fontInspect.showModal();
 return true;
}
listen(fontInspect.querySelector('[data-font-inspect-close]'),'click',()=>fontInspect.close());
listen(fontInspect,'close',()=>fontOptions.focus({preventScroll:true}));
listen(widePickers,'change',()=>{if(!widePickers.matches&&fontInspect.open)fontInspect.close()});
const heroDrag=host.querySelector('.numeral-hero-drag');
let heroPointer=null;
listen(heroDrag,'pointerdown',event=>{
 if(event.button!==0||!sceneReady()||inspectPhase!=='group')return;
 heroPointer={id:event.pointerId,x:event.clientX,y:event.clientY,lastX:event.clientX,lastY:event.clientY,moved:false,hero:rendererControls.isNumeralHero?.(event.clientX,event.clientY)};
 heroDrag.setPointerCapture(event.pointerId);
});
listen(heroDrag,'pointermove',event=>{
 const d=heroPointer;if(!d||event.pointerId!==d.id)return;
 if(!d.moved&&Math.hypot(event.clientX-d.x,event.clientY-d.y)>7){
  d.moved=true;if(d.hero)d.hero=!!rendererControls.startNumeralRotation?.();
 }
 if(d.hero&&d.moved)rendererControls.rotateNumeral?.(event.clientX-d.lastX,event.clientY-d.lastY);
 d.lastX=event.clientX;d.lastY=event.clientY;
});
function finishHeroPointer(event){
 const d=heroPointer;if(!d||event.pointerId!==d.id)return;
 heroPointer=null;if(heroDrag.hasPointerCapture(d.id))heroDrag.releasePointerCapture(d.id);
 if(d.hero&&d.moved)rendererControls.finishNumeralRotation?.();
 else if(event.type==='pointerup'){
  const dx=event.clientX-d.x,dy=event.clientY-d.y;
  if(!d.moved){if(d.hero&&openFontInspect())return;rendererControls.pickNumeralDie?.(event.clientX,event.clientY)}
  else if(Math.abs(dy)>36&&Math.abs(dy)>Math.abs(dx))scrollToStage(Math.round(scrollTarget)+(dy<0?1:-1));
  else if(Math.abs(dx)>36){const dir=dx<0?1:-1;if(visualScroll===2)chooseFont(fontIndex+dir);else inkPicker.step(dir)}
 }
}
for(const type of ['pointerup','pointercancel','lostpointercapture'])listen(heroDrag,type,finishHeroPointer);
let fontPointer=null;
listen(fontScroll,'pointerdown',event=>{
 if((visualScroll!==2&&visualScroll!==3)||event.button!==0)return;
 fontPointer={id:event.pointerId,x:event.clientX,y:event.clientY,left:fontScroll.scrollLeft,moved:false,mouse:event.pointerType==='mouse'};
});
listen(fontScroll,'pointermove',event=>{
 const d=fontPointer;if(!d||event.pointerId!==d.id)return;
 if(Math.hypot(event.clientX-d.x,event.clientY-d.y)>7)d.moved=true;
 if(visualScroll===2&&d.mouse&&d.moved&&Math.abs(event.clientX-d.x)>Math.abs(event.clientY-d.y)){
  if(!fontScroll.hasPointerCapture(d.id)){fontScroll.setPointerCapture(d.id);fontScroll.classList.add('is-dragging')}
  event.preventDefault();fontScroll.scrollLeft=d.left-(event.clientX-d.x);
 }
});
function finishFontPointer(event){
 const d=fontPointer;if(!d||event.pointerId!==d.id)return;
 fontPointer=null;fontScroll.classList.remove('is-dragging');
 if(fontScroll.hasPointerCapture(d.id))fontScroll.releasePointerCapture(d.id);
 if(event.type==='pointerup'&&!d.moved&&Math.hypot(event.clientX-d.x,event.clientY-d.y)<8)rendererControls.pickNumeralDie?.(event.clientX,event.clientY);
 else if(visualScroll===2&&d.mouse&&d.moved)chooseFont(Math.round(fontScroll.scrollLeft/fontRange()*(fonts.length-1)));
}
for(const name of ['pointerup','pointercancel','lostpointercapture'])listen(fontScroll,name,finishFontPointer);
screen.dataset.focusDie='d20';screen.dataset.font=activeFont;
// The moving Color scene uses the same visible-mesh hit test as Numerals.
let colorPointer=null,colorFocusIndex=5;
const grabHit=host.querySelector('.grab-hit'),GRAB_DELAY=220;
function chooseColorFocus(index){
 if(!groupReady()||index==null)return;
 const slot=index===7?0:index;
 colorFocusIndex=slot;screen.dataset.colorFocusDie=dice[slot].shape;
 if(rendererControls.focusGroupDie)rendererControls.focusGroupDie(slot,visualScroll===4);
 else{fallbackFlow.focusDie(slot,true);refreshFallback()}
}
function stepGroup(dir){
 if(!groupReady())return;
 const slot=rendererControls.stepGroupDie?rendererControls.stepGroupDie(dir,visualScroll===4):fallbackFlow.stepGroup(dir,visualScroll===4?fallbackFlow.focusOffset(focusIndex):0,true);
 if(slot==null||slot<0)return;
 colorFocusIndex=slot;screen.dataset.colorFocusDie=dice[slot].shape;
 if(!rendererControls.stepGroupDie)refreshFallback();
}
function colorHit(x,y){
 const hit=rendererControls.pickRenderedDie?.(x,y);
 if(hit!==undefined)return hit;
 // Static image fallback when WebGL is unavailable.
 let nearest=null,depth=-Infinity;
 for(const [index,die] of dice.entries()){
  if(die.el.hidden||!die.lastPose)continue;
  const b=die.el.getBoundingClientRect();
  if(b.width>0&&Math.hypot(x-b.x-b.width/2,y-b.y-b.height/2)<=b.width/2&&die.lastPose.z>depth){
   nearest=index;depth=die.lastPose.z;
  }
 }
 return nearest;
}
listen(sceneEl,'pointerdown',event=>{
 if(event.button!==0||!event.isPrimary||colorPointer||grabActive())return;
 const onGrab=grabHit.contains(event.target)&&grabReady();
 if(!groupReady()&&!onGrab)return;
 const index=colorHit(event.clientX,event.clientY);
 const d=colorPointer={id:event.pointerId,startedAt:event.timeStamp,x:event.clientX,y:event.clientY,lastX:event.clientX,lastY:event.clientY,index,moved:false,onGrab,stage:visualScroll,touch:event.pointerType==='touch',left:shapeScroll.scrollLeft,timer:0,held:false};
 if(!onGrab)return;
 sceneEl.setPointerCapture(d.id);
 if(index==null||index!==Number(grabHit.dataset.index))return;
 d.timer=later(()=>{
  if(colorPointer!==d||d.moved||!grabReady()||d.stage!==visualScroll)return;
  if(rendererControls.beginGrab?.(d.index)){
   d.held=true;inspectTap=createInspectTap();screen.dataset.grab='true';grabHit.hidden=true;
  }
 },GRAB_DELAY);
});
listen(sceneEl,'contextmenu',event=>{if(colorPointer?.onGrab||grabActive())event.preventDefault()});
listen(sceneEl,'pointermove',event=>{
 const d=colorPointer;if(!d||d.id!==event.pointerId)return;
 const dx=event.clientX-d.x,dy=event.clientY-d.y;
 if(d.held){
  rendererControls.rotateInspect?.(event.clientX-d.lastX,event.clientY-d.lastY);
  d.lastX=event.clientX;d.lastY=event.clientY;return;
 }
 if(!d.moved&&Math.hypot(dx,dy)>7){
  d.moved=true;clearLater(d.timer);
  d.axis=Math.abs(dx)>Math.abs(dy)?'x':'y';
  if(d.onGrab&&d.stage===1&&d.axis==='x'){
   shapeTarget=null;shapeDrag=d;shapeScroll.classList.add('is-dragging');
  }
 }
 if(d.moved&&d.axis==='x'&&!sceneEl.hasPointerCapture(d.id))sceneEl.setPointerCapture(d.id);
 if(shapeDrag===d)shapeScroll.scrollLeft=d.left-dx;
 d.lastX=event.clientX;d.lastY=event.clientY;
});
function finishColorPointer(event){
 const d=colorPointer;if(!d||d.id!==event.pointerId)return;
 if(event.type==='lostpointercapture'&&event.target!==sceneEl)return;
 if(event.type==='pointerleave'&&sceneEl.hasPointerCapture(d.id))return;
 colorPointer=null;clearLater(d.timer);
 if(sceneEl.hasPointerCapture(d.id))sceneEl.releasePointerCapture(d.id);
 if(d.held){rendererControls.endGrab?.();return}
 if(shapeDrag===d){
  shapeDrag=null;shapeScroll.classList.remove('is-dragging');
  const dx=event.clientX-d.x;
  selectShape(event.type==='pointerup'&&Math.abs(dx)>36?(dx<0?1:0):Math.round(d.left/horizontalRange()));return;
 }
 if(event.type!=='pointerup'||d.stage!==visualScroll)return;
 const dx=event.clientX-d.x,dy=event.clientY-d.y;
 if(d.moved){
  if(d.axis==='x'&&Math.abs(dx)>36&&d.stage!==1)stepGroup(dx<0?1:-1);
  else if(d.onGrab&&d.touch&&d.axis==='y'&&Math.abs(dy)>36)scrollToStage(d.stage+(dy<0?1:-1));
  return;
 }
 if(d.stage!==1&&Math.hypot(dx,dy)<8){
  const action=inspectTap(d.index,d.startedAt,d.x,d.y);
  if(action?.kind==='focus')chooseColorFocus(action.index);
  if(action?.kind==='inspect')openInspect(action.index);
 }
}
function cancelGrabPointer(){
 if(colorPointer)finishColorPointer({pointerId:colorPointer.id,type:'pointercancel'});
}
for(const name of ['pointerup','pointercancel','lostpointercapture','pointerleave'])listen(sceneEl,name,finishColorPointer);
listen(window,'pointerdown',event=>{
 if(colorPointer?.onGrab&&colorPointer.id!==event.pointerId){cancelGrabPointer();event.stopPropagation()}
 else if(grabActive())event.stopPropagation();
},{capture:true});
listen(window,'blur',cancelGrabPointer);
listen(window,'keydown',event=>{if(grabActive()&&event.key==='Escape'){event.preventDefault();cancelGrabPointer()}},{capture:true});
listen(document,'visibilitychange',()=>{if(document.hidden)cancelGrabPointer()});
listen(sceneEl,'keydown',event=>{
 if(event.target!==sceneEl)return;
 if(inspectPhase!=='group'){
  if(['ArrowLeft','ArrowRight'].includes(event.key)){event.preventDefault();stepInspect(event.key==='ArrowRight'?1:-1)}
  return;
 }
 if(!groupReady())return;
 if(event.key==='Enter'||event.key===' '){event.preventDefault();openInspect(colorFocusIndex);return}
 if(!['ArrowLeft','ArrowRight'].includes(event.key))return;
 event.preventDefault();stepGroup(event.key==='ArrowRight'?1:-1);
});
listen(host.querySelector('[data-inspect-close]'),'click',closeInspect);
listen(window,'keydown',event=>{if(event.key==='Escape'&&inspectPhase!=='group'&&!host.querySelector('.inspect-media-dialog[open]')){event.preventDefault();closeInspect()}});
let inspectPointer=null;
listen(screen,'pointerdown',event=>{
 if(inspectPhase==='group'||inspectPhase==='exiting'||event.button!==0||event.target.closest('button,.motion-debug,.inspect-interactive'))return;
 const hero=screen.dataset.inspectMedia!=='true'&&sceneEl.contains(event.target)&&rendererControls.inspectHeroHit?.(event.clientX,event.clientY);
 inspectPointer={id:event.pointerId,x:event.clientX,y:event.clientY,lastX:event.clientX,lastY:event.clientY,hero,moved:false};
 screen.setPointerCapture(event.pointerId);
 if(hero)rendererControls.startInspectRotation?.();
});
listen(screen,'pointermove',event=>{
 const d=inspectPointer;if(!d||event.pointerId!==d.id)return;
 if(Math.hypot(event.clientX-d.x,event.clientY-d.y)>7)d.moved=true;
 if(d.hero&&d.moved)rendererControls.rotateInspect?.(event.clientX-d.lastX,event.clientY-d.lastY);
 d.lastX=event.clientX;d.lastY=event.clientY;
});
function finishInspectPointer(event){
 const d=inspectPointer;if(!d||event.pointerId!==d.id)return;
 inspectPointer=null;if(screen.hasPointerCapture(d.id))screen.releasePointerCapture(d.id);
 if(d.hero)rendererControls.finishInspectRotation?.();
 else if(event.type==='pointerup'&&d.moved){
  const dx=event.clientX-d.x,dy=event.clientY-d.y;
  if(Math.abs(dy)>36&&Math.abs(dy)>Math.abs(dx))closeInspect();
  else if(Math.abs(dx)>36)stepInspect(dx<0?1:-1);
 }
}
for(const type of ['pointerup','pointercancel','lostpointercapture'])listen(screen,type,finishInspectPointer);
const fillerScroll=host.querySelector('.filler-options');
let fillerIndex=0;
screen.dataset.fillerLayout='carousel';
function configuration(){return cloneSet(getConfiguration())}
function selectFiller(index){
 const previous=legacyFiller??fillers[fillerIndex].id;
 fillerIndex=index;
 legacyFiller=null;
 screen.dataset.filler=fillers[fillerIndex].id;
 rendererControls.updateFiller?.(screen.dataset.filler);
 if(previous!==screen.dataset.filler&&visualScroll===4&&inspectPhase==='group')rendererControls.beginFillerReview?.();
 updateStyle({filler:fillers[fillerIndex].id});
}
const fillerPicker=createPicker(fillerScroll,fillers,{
 kind:'filler',active:()=>visualScroll===4,emptyLabel:sceneCopy.chooseFiller,
 content(b,item){
  const img=document.createElement('img');img.className='filler-photo';img.src=assetBase+fillerPreviewImage(item.id);img.alt='';img.draggable=false;
  face(b).append(img);label(b,item.name,'filler-label');
 },
 onSelect(item,i){selectFiller(i)}
});
selectFiller(0);
function horizontalRange(){return Math.max(1,shapeScroll.scrollWidth-shapeScroll.clientWidth)}
function selectShape(value,immediate=false,fromPicker=false){
 shapeTarget=fromPicker?value:null;
 shapeScroll.scrollTo({left:horizontalRange()*value,behavior:immediate||paletteMotion.matches?'instant':'smooth'});
}
function readShape(){
 if(visualScroll!==1)return;
 horizontal=scrollProgressAt(shapeScroll.scrollLeft,[0,horizontalRange()]);
 if(paletteMotion.matches)horizontal=Math.round(horizontal);
 if(shapeTarget===null||horizontal===shapeTarget){shapeTarget=null;shapePicker.sync(Math.round(horizontal))}
 applyScroll(visualScroll);
}
listen(shapeScroll,'scroll',readShape,{passive:true});
listen(shapeScroll,'scrollend',()=>{
 if(!shapeDrag&&visualScroll===1&&Math.abs(horizontal-Math.round(horizontal))>.002)selectShape(Math.round(horizontal));
});
listen(shapeScroll,'pointerdown',event=>{
 shapeTarget=null;
 if(event.pointerType==='mouse'&&event.button===0&&visualScroll===1){
  shapeDrag={id:event.pointerId,x:event.clientX,left:shapeScroll.scrollLeft,moved:false};
 }
});
listen(shapeScroll,'pointermove',event=>{
 if(!shapeDrag||shapeDrag.id!==event.pointerId)return;
 if(!(event.buttons&1)){finishShapeDrag(event);return}
 const dx=event.clientX-shapeDrag.x;
 if(!shapeDrag.moved&&Math.abs(dx)<5)return;
 if(!shapeDrag.moved){shapeDrag.moved=true;shapeScroll.classList.add('is-dragging');shapeScroll.setPointerCapture(event.pointerId)}
 event.preventDefault();shapeScroll.scrollLeft=shapeDrag.left-dx;
});
function finishShapeDrag(event){
 if(!shapeDrag||shapeDrag.id!==event.pointerId)return;
 shapeDrag=null;shapeScroll.classList.remove('is-dragging');
 if(shapeScroll.hasPointerCapture(event.pointerId))shapeScroll.releasePointerCapture(event.pointerId);
 selectShape(Math.round(shapeScroll.scrollLeft/horizontalRange()));
}
for(const type of ['pointerup','pointercancel','lostpointercapture'])listen(shapeScroll,type,finishShapeDrag);
listen(shapeScroll,'keydown',event=>{
 if(!['ArrowLeft','ArrowRight','Home','End'].includes(event.key))return;
 event.preventDefault();selectShape(event.key==='ArrowRight'||event.key==='End'?1:0);
});
observeResize(()=>selectShape(Math.round(horizontal),true)).observe(shapeScroll);
// Independent, seekable animations. Neither region controls the other or the canvas.
function slideTimeline(items,axis){
 const timeline=gsap.timeline({paused:true,defaults:{duration:1,ease:'sine.inOut'}});timelines.add(timeline);
 gsap.set(items,{[axis]:i=>i?100:0,opacity:i=>i?0:1});
 for(let i=0;i<items.length-1;i++){
  timeline.fromTo(items[i],{[axis]:0,opacity:1},{[axis]:-100,opacity:0,immediateRender:false},i);
  timeline.fromTo(items[i+1],{[axis]:100,opacity:0},{[axis]:0,opacity:1,immediateRender:false},i);
 }
 return timeline;
}
const questionSlides=slideTimeline([...host.querySelectorAll('.question > span:not(.inspect-heading)')],'xPercent');
const pickerSlides=slideTimeline([colorPanel,shapePanel,fontPanel,inkPanel,fillerPanel],'yPercent');
function applyScroll(value){
 if(value!==1&&visualScroll===1){
  horizontal=shapeTarget??Math.round(horizontal);
  selectShape(horizontal,true);shapePicker.sync(horizontal);
 }
 visualScroll=value;
 const {stage,shape}=constructorScrollAt(value,horizontal);
 scrollState=constructorScrollAt(sceneMotion.progress,horizontal,false);
 screen.dataset.inkStep=String(value>=2.5&&value<3.5);screen.dataset.stage=stage;screen.dataset.shape=shape;
 questionSlides.time(value);
 pickerSlides.time(value);
 reflectControls(value,stage);
 if(!canvasClock){if(!scenePaused)sceneMotion.request(Math.round(scrollTarget),true);scrollState=constructorScrollAt(sceneMotion.progress,horizontal,false);reflectControls(value,stage);if(rendererControls.updateConstructor)rendererControls.updateConstructor();else refreshFallback()}
 const config=getConfiguration();
 emitConstructorState(config.forms.d4===scrollState.shape?config:{...config,forms:{...config.forms,d4:scrollState.shape}});
}
const desktopSteps=host.querySelector('.desktop-steps');
const desktopStageButtons=[...desktopSteps.querySelectorAll('[data-stage-target]')];
function reflectControls(value,stage=constructorScrollAt(value,horizontal).stage){
 reflectShapePagination();
 desktopSteps.inert=inspectPhase!=='group'||grabActive();
 for(const button of desktopStageButtons){
  const current=Number(button.dataset.stageTarget)===Math.round(value);
  if(current)button.setAttribute('aria-current','step');else button.removeAttribute('aria-current');
 }
 const isShape=stage==='shape',isFont=stage==='numerals'&&value<2.5,isInk=stage==='numerals'&&value>=2.5,isFiller=stage==='filler';
 for(const [element,hidden] of [[colorPanel,value!==0],[shapePanel,value!==1],[pathControls,!debugPaths||(value!==0&&value!==4)],[shapeScroll,value!==1],[fontPanel,value!==2],[inkPanel,value!==3],[fontScroll,value!==2&&value!==3],[fillerPanel,value!==4]]){
  const disabled=hidden||inspectPhase!=='group'||(!sceneReady()&&element!==pathControls);
  if(element.inert!==disabled)element.inert=disabled;
  if(element.getAttribute('aria-hidden')!==String(disabled))element.setAttribute('aria-hidden',String(disabled));
 }
 host.querySelector('.color-question').setAttribute('aria-hidden',String(stage!=='color'));
 host.querySelector('.shape-question').setAttribute('aria-hidden',String(!isShape));
 host.querySelector('.font-question').setAttribute('aria-hidden',String(!isFont));
 host.querySelector('.ink-question').setAttribute('aria-hidden',String(!isInk));
 host.querySelector('.filler-question').setAttribute('aria-hidden',String(!isFiller));
 if(inspectPhase!=='group')for(const q of host.querySelectorAll('.question > span:not(.inspect-heading)'))q.setAttribute('aria-hidden','true');
 heroDrag.hidden=!(inspectPhase==='group'&&sceneReady()&&(value===2||value===3));
 if(!grabReady())grabHit.hidden=true;
 sceneEl.tabIndex=value===0||value===4?0:-1;
 sceneEl.setAttribute('aria-label',inspectPhase!=='group'?sceneCopy.inspectScene:(isFont||isInk)?sceneCopy.numeralScene:isShape?sceneCopy.shapeScene:value===0?sceneCopy.colorScene:sceneCopy.sceneGroup);
}
// Only the render clock advances the canvas; the panels keep their own scroll timelines.
function advanceScene(delta,frameMs=delta){
 const wasReady=sceneReady();
 const motionDelta=scenePaused?sceneStep:delta*sceneRate;
 sceneStep=0;
 sceneMotion.advance(motionDelta);
 scrollState=constructorScrollAt(sceneMotion.progress,horizontal,false);
 if(wasReady!==sceneReady())reflectControls(visualScroll);
 if(debugPaths)updateMotionDebug(frameMs);
 return {state:scrollState,delta:motionDelta};
}
const stageScroller=host.querySelector('.constructor-scroll');
const stopElements=Array.from(stageScroller.querySelectorAll('.scroll-stop'));
function snapStops(){
 const root=stageScroller;
 const max=Math.max(0,root.scrollHeight-root.clientHeight);
 return stopElements.map(el=>Math.max(0,Math.min(max,el.getBoundingClientRect().top-root.getBoundingClientRect().top+root.scrollTop)));
}
/** @param {number} index */
function scrollToStage(index,immediate=false){
 const stops=snapStops();
 const target=stops[Math.max(0,Math.min(stops.length-1,index))];
 stageScroller.scrollTo({top:target,behavior:immediate||paletteMotion.matches?'instant':'smooth'});
}
listen(desktopSteps,'click',event=>{
 const button=event.target.closest('[data-stage-target]');
 if(button&&inspectPhase==='group'&&!grabActive())scrollToStage(Number(button.dataset.stageTarget));
});
function settleVertical(){
 if(getComputedStyle(stageScroller).scrollSnapType==="none")return;
 const progress=scrollProgressAt(stageScroller.scrollTop,snapStops());
 if(!Number.isInteger(progress))scrollToStage(Math.round(progress));
}
// One wheel burst selects one item. Native touch scrolling and pointer drag
// still use the existing scroll-snap tracks; no new animation timeline.
const wheelTracks=new Map();
function bindWheelStep(element,step){
 wheelTracks.set(element,{step,last:0,used:false,total:0});
}
function routeWheel(event){
 if(event.defaultPrevented||event.ctrlKey)return;
 if(fontInspect.open){event.preventDefault();return}
 if(grabActive()){event.preventDefault();return}
 const now=performance.now();
 if(inspectPhase!=='group'||now<inspectWheelUntil){
  if(inspectPhase!=='group'&&event.target.closest('.inspect-interactive'))return;
  event.preventDefault();
  if(inspectPhase==='group'||inspectPhase==='exiting'){inspectWheelUntil=now+180;return}
  if(now<inspectWheelUntil){inspectWheelUntil=now+180;return}
  inspectWheelUntil=now+250;
  const dx=horizontalWheelDelta(event.deltaX,event.deltaY,event.deltaMode,event.shiftKey,event.ctrlKey,host.clientWidth);
  if(dx)stepInspect(Math.sign(dx));else if(event.deltaY)closeInspect();
  return;
 }
 // Use the surface currently under the pointer, not a previous wheel target
 // that Chromium may retain while a scroll-snap transition is finishing.
 const hit=document.elementFromPoint(event.clientX,event.clientY)||event.target;
 const gallery=grabHit.contains(hit)&&visualScroll===1?shapeScroll:heroDrag.contains(hit)&&!heroDrag.hidden?fontScroll:[scroller,shapeOptions,shapeScroll,fontOptions,inkOptions,fontScroll,fillerScroll].find(el=>el.contains(hit)&&!el.closest('[inert]'))??(groupReady()&&sceneEl.contains(hit)?sceneEl:null);
 if(gallery?.dataset.layout==='grid'){event.preventDefault();return}
 const dx=horizontalWheelDelta(event.deltaX,event.deltaY,event.deltaMode,event.shiftKey,event.ctrlKey,gallery?.clientWidth||host.clientWidth);
 const verticalPicker=widePickers.matches&&gallery?.classList.contains('picker-track');
 const element=verticalPicker?gallery:dx?gallery:stageScroller;
 if(!element)return;
 const verticalDelta=!event.shiftKey&&Math.abs(event.deltaY)>=Math.abs(event.deltaX)?event.deltaY*(event.deltaMode===1?16:event.deltaMode===2?(verticalPicker?gallery.clientHeight:host.clientHeight):1):0;
 const delta=dx||verticalDelta;
 if(!delta)return;
 event.preventDefault();
 const track=wheelTracks.get(element);
 if(!track.last||now-track.last>180){track.used=false;track.total=0}
 track.last=now;
 if(track.used)return;
 track.total+=delta;
 if(Math.abs(track.total)<12)return;
 track.used=true;track.step(Math.sign(track.total));
}
bindWheelStep(sceneEl,dir=>stepGroup(dir));
bindWheelStep(scroller,dir=>colorPicker.step(dir));
bindWheelStep(shapeOptions,dir=>shapePicker.step(dir));
bindWheelStep(shapeScroll,dir=>{if(visualScroll===1)selectShape(dir>0?1:0)});
bindWheelStep(fontOptions,dir=>fontPicker.step(dir));
bindWheelStep(inkOptions,dir=>inkPicker.step(dir));
bindWheelStep(fontScroll,dir=>{if(visualScroll===2)chooseFont(fontIndex+dir);else if(visualScroll===3)inkPicker.step(dir)});
bindWheelStep(fillerScroll,dir=>fillerPicker.step(dir));
bindWheelStep(stageScroller,dir=>scrollToStage(Math.round(scrollTarget)+dir));
listen(stageScroller,'wheel',routeWheel,{capture:true,passive:false});

function tickScroll(time){
 scrollRaf=0;const dt=scrollLast?Math.min(time-scrollLast,100):16.7;scrollLast=time;
 const diff=scrollTarget-visualScroll;
 applyScroll(Math.abs(diff)<.001?scrollTarget:visualScroll+diff*(1-Math.exp(-dt/85)));
 if(visualScroll!==scrollTarget)scrollRaf=nextFrame(tickScroll);else scrollLast=0;
}
function readScroll(){
 if(fontInspect.open){const target=snapStops()[2];if(Math.abs(stageScroller.scrollTop-target)>2)stageScroller.scrollTo({top:target,behavior:'instant'});return}
 if(grabActive()){
  const target=snapStops()[Math.round(visualScroll)];
  if(Math.abs(stageScroller.scrollTop-target)>2){cancelGrabPointer();stageScroller.scrollTo({top:target,behavior:'instant'})}
  return;
 }
 if(colorPointer?.onGrab&&Math.abs(stageScroller.scrollTop-snapStops()[colorPointer.stage])>2)cancelGrabPointer();
 if(inspectPhase!=='group'){
  const target=snapStops()[inspectStage];
  if(Math.abs(stageScroller.scrollTop-target)>2){closeInspect();stageScroller.scrollTo({top:target,behavior:'instant'})}
  return;
 }
 scrollTarget=scrollProgressAt(stageScroller.scrollTop,snapStops());
 if(!scenePaused)sceneMotion.request(Math.round(scrollTarget),paletteMotion.matches||!canvasClock);
 if(paletteMotion.matches){cancelFrame(scrollRaf);scrollRaf=0;scrollLast=0;applyScroll(Math.round(scrollTarget));return}
 if(!scrollRaf&&visualScroll!==scrollTarget)scrollRaf=nextFrame(tickScroll);
}
listen(stageScroller,'scroll',readScroll,{passive:true});
listen(stageScroller,'scrollend',settleVertical);
if(!('onscrollend' in stageScroller)){let timer;listen(stageScroller,'scroll',()=>{clearLater(timer);timer=later(settleVertical,200)},{passive:true})}
let lastWidth=host.clientWidth,lastHeight=host.clientHeight;
 observeResize(()=>{
  if(lastWidth===host.clientWidth&&lastHeight===host.clientHeight)return;
  lastWidth=host.clientWidth;lastHeight=host.clientHeight;
  const stage=Math.round(scrollTarget);
  host.style.setProperty('--constructor-height',lastHeight+'px');
  scrollToStage(stage,true);readScroll();
 }).observe(host);
listen(paletteMotion,'change',()=>{readScroll();notifyInspection()});
const motionDebug=host.querySelector('.motion-debug');
motionDebug.hidden=!debugPaths;
const debugHistory=[];
let debugLast=0;
function updateMotionDebug(frameMs){
 if(!motionDebug.open||performance.now()-debugLast<80)return;
 debugLast=performance.now();
 const p=sceneMotion.progress,v=sceneMotion.velocity*1000,a=sceneMotion.acceleration*1000000;
 const seek=motionDebug.querySelector('[data-motion-seek]');
 if(document.activeElement!==seek)seek.value=String(p);
 motionDebug.querySelector('[data-motion-stats]').textContent='p '+p.toFixed(3)+' → '+sceneMotion.target.toFixed(3)+' · '+(frameMs>0?(1000/frameMs).toFixed(0):'–')+' FPS / '+frameMs.toFixed(1)+' ms\nv '+v.toFixed(2)+' stage/s · a '+a.toFixed(2)+' stage/s²';
 debugHistory.push([v,a]);if(debugHistory.length>60)debugHistory.shift();
 for(const [key,i] of [['velocity',0],['acceleration',1]]){
  const max=Math.max(.001,...debugHistory.map(x=>Math.abs(x[i])));
  motionDebug.querySelector('[data-motion-'+key+']').setAttribute('points',debugHistory.map((x,j)=>[j*300/59,24-22*x[i]/max].join(',')).join(' '));
 }
}
if(debugPaths){
 const pause=motionDebug.querySelector('[data-motion-pause]');
 function setPaused(value){
  scenePaused=value;pause.textContent=value?'Resume':'Pause';
  if(!value){sceneMotion.request(Math.round(scrollTarget),paletteMotion.matches||!canvasClock);if(!canvasClock){scrollState=constructorScrollAt(sceneMotion.progress,horizontal,false);rendererControls.updateConstructor?.()}}
  reflectControls(visualScroll);
 }
 listen(pause,'click',()=>setPaused(!scenePaused));
 listen(motionDebug.querySelector('[data-motion-step]'),'click',()=>{setPaused(true);sceneStep=1000/60*sceneRate;if(!canvasClock){advanceScene(0);rendererControls.updateConstructor?.()}});
 listen(motionDebug.querySelector('[data-motion-seek]'),'input',event=>{
  setPaused(true);sceneMotion.seek(Number(event.target.value));sceneMotion.request(Math.round(scrollTarget));
  scrollState=constructorScrollAt(sceneMotion.progress,horizontal,false);
  if(!canvasClock)rendererControls.updateConstructor?.();
 });
 listen(motionDebug.querySelector('[data-motion-rate]'),'input',event=>sceneRate=Number(event.target.value));
 listen(motionDebug.querySelector('[data-motion-ease]'),'change',event=>sceneMotion.easing=event.target.value);
 for(const input of motionDebug.querySelectorAll('[data-motion-duration]')){
 input.value=String(sceneMotion.durations[Number(input.dataset.motionDuration)]);
 listen(input,'change',()=>{
  const value=Math.max(200,Math.min(5000,Number(input.value)||sceneMotion.durations[Number(input.dataset.motionDuration)]));
  sceneMotion.durations[Number(input.dataset.motionDuration)]=value;input.value=String(value);
 });}
}
const preview={dice,palette,pickRenderedDie:(x,y)=>rendererControls.pickRenderedDie?.(x,y),setDieState,get selected(){return selected},selectColor,get path(){return path},setPath,reflectPath,setFallback,get scrollState(){return scrollState},advanceScene,setCanvasClock(active){canvasClock=active;if(!active&&!scenePaused){sceneMotion.request(Math.round(scrollTarget),true);scrollState=constructorScrollAt(sceneMotion.progress,horizontal,false);reflectControls(visualScroll)}},get sceneMoving(){return sceneMotion.moving},get sceneProgress(){return sceneMotion.progress},get motionPaused(){return scenePaused},get groupDirection(){return rendererControls.readGroupDirection?.()??fallbackFlow.direction},get groupVelocity(){return rendererControls.readGroupVelocity?.()??fallbackFlow.velocity},get inspectPhase(){return inspectPhase},get inspectIndex(){return inspectIndex},inspectFinished,fallbackInspect,grabReady,grabFinished(){screen.dataset.grab="false";reflectControls(visualScroll)},cancelGrabPointer,get focusIndex(){return focusIndex},orbitSlots,chooseFocus,get font(){return activeFont},get ink(){return activeInk},get filler(){return legacyFiller??fillers[fillerIndex].id},get fillerLayout(){return fillerScroll.dataset.layout},get configuration(){return configuration()}};
applyScroll(0);readScroll();

// Report committed choices to the owning React component.
/** @param {Partial<import('@/lib/setPrototype').SetConfiguration['style']>} style */
function updateStyle(style){
 if(!initialized||disposed)return;
 const config=getConfiguration();
 if(Object.entries(style).every(([key,value])=>config.style[key]===value))return;
 emitConstructorState({...config,style:{...config.style,...style}});
}
/** @param {import('@/lib/setPrototype').SetConfiguration} [next] */
function emitConstructorState(next=getConfiguration()){
 if(!initialized||disposed)return;
 const stage=Math.round(visualScroll);
 if(next!==lastPublishedConfig||stage!==lastPublishedStage){
  lastPublishedConfig=next;lastPublishedStage=stage;onState(next,stage);
 }
}
/** @param {import('@/lib/setPrototype').SetConfiguration} config @param {number} [index] */
function initializeConstructor(config,index){
 if(!config?.style||!config.forms||(index!==undefined&&(!Number.isInteger(index)||index<0||index>4)))return;
 if(index===undefined&&inspectPhase!=='inspect')return;
 initialized=false;
 const color=allPalette.find(item=>item[0]===config.style.bodyColor);
 if(color)selectColor(color);
 const font=fonts.findIndex(item=>item[0]===config.style.numeralFont);
 if(font>=0)chooseFont(font);
 const ink=numeralColors.findIndex(item=>item.id===config.style.numeralColor);
 if(ink>=0){activeInk=numeralColors[ink].id;inkPicker.sync(ink);host.dataset.setInk=activeInk;rendererControls.updateInk?.(activeInk)}
 const filler=fillers.findIndex(item=>item.id===config.style.filler);
 if(filler>=0){selectFiller(filler);fillerPicker.sync(filler)}
 else{
  legacyFiller=config.style.filler;
  screen.dataset.filler=legacyFiller;
  rendererControls.updateFiller?.(legacyFiller);
  fillerPicker.sync(-1);
 }
 horizontal=config.forms.d4==='pyramid'?1:0;shapePicker.sync(horizontal);selectShape(horizontal,true);
 if(index!==undefined){
  scrollTarget=index;sceneMotion.request(index,true);scrollToStage(index,true);applyScroll(index);
 }else{
  // Preserve the inspected logical type and the current stage.
  applyScroll(visualScroll);
  rendererControls.updateConstructor?.();
 }
 initialized=true;emitConstructorState(config);
}

async function startRenderer(){
let renderer;
try{
 renderer=new THREE.WebGLRenderer({alpha:true,antialias:true,powerPreference:'high-performance'});
 renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.5));
 renderer.outputColorSpace=THREE.SRGBColorSpace;
 renderer.toneMapping=THREE.ACESFilmicToneMapping;
 renderer.setClearColor(0xffffff,0);
 renderer.domElement.setAttribute('aria-hidden','true');
 sceneEl.append(renderer.domElement);
 onDispose.push(()=>{renderer.dispose();renderer.domElement.remove()});
}catch(error){for(const die of dice)preview.setDieState(die,'fallback');host.dataset.graphics='fallback';console.warn('WebGL unavailable',error.message);}
if(renderer){
 const world=new THREE.Scene(),camera=new THREE.PerspectiveCamera(2*Math.atan(CAMERA_HALF_SPAN/CAMERA_DISTANCE)*180/Math.PI,1,.1,10);
 camera.position.set(0,0,CAMERA_DISTANCE);
 const environment=await new HDRLoader().loadAsync(assetBase+'/environments/catalog-rim.hdr').catch(()=>null);
 if(disposed){environment?.dispose();return}
 renderer.toneMappingExposure=environment ? .76 : 1;
 const ambient=new THREE.HemisphereLight(0xffffff,0xb9b2ad,environment ? .95 : 1.6);world.add(ambient);
 const post=createDicePostprocessing(renderer,world,camera,renderer.toneMappingExposure);
 let studioMap=null,lastStudio=post.studio;
 let lost=false,activeShell=preview.selected[3],paintedShell=activeShell,paint=null,frame=0,last=0,loaded=false;
 const flow=createDiceMotion(preview.path,gsap.parseEase("sine.inOut"),{cyclePaths:true});
 const publishAtmosphere=createAtmosphereClock(screen);
 let previousNumeralTime=0;
 let numeralTime=0,faceTime=0,swap=null,fontRevision=0,fillerOffset=null,shapeOffset=null,manualFace=null,inspectedShape=null;
 // Inspection is local to the same scene. A seekable GSAP clock is advanced by the render loop.
 const INSPECT={enter:900,exchange:700,exit:900,brake:500,dim:.18,idle:1200,faceTurn:700},GRAB={enter:260,exit:320,dim:.28,scale:1.16};
 let inspection=null,removeRenderControls=()=>{};
 onDispose.push(()=>{inspection?.tween.kill();for(const die of dice)die.cast?.dispose();world.environment?.dispose();studioMap?.dispose();environment?.dispose();removeRenderControls();post.dispose()});
 const physicalIndex=slot=>slot===0&&preview.scrollState.shape==='pyramid'?7:slot;
 const inspectSnapshots=()=>dice.map(d=>({pose:d.lastPose,quat:d.object?.quaternion.clone(),dim:d.inspectDim??1}));
 function nearestFace(die,quaternion){
  const order=die.faceOrder??[];
  if(!order.length)return [];
  const nearest=order.reduce((a,b)=>Math.abs(die.faceQuats[b].dot(quaternion))>Math.abs(die.faceQuats[a].dot(quaternion))?b:a);
  const i=order.indexOf(nearest);
  return [...order.slice(i),...order.slice(0,i)];
 }
 function inspectLeg(phase,slot,duration,first=false,grab=false){
  const from=inspectSnapshots(),previousSlot=inspection?.slot??null,die=dice[grab?slot:physicalIndex(slot)],q=die.object?.quaternion.clone()??new THREE.Quaternion();
  const clock={mix:0};
  inspection?.tween.kill();
  inspection={phase,slot,previousSlot,from,clock,elapsed:0,duration,first,grab,order:nearestFace(die,q),faceTime:0,rotation:q,manual:grab&&phase==='entering',idle:0,resume:null,
   tween:gsap.to(clock,{mix:1,duration:duration/1000,ease:'sine.inOut',paused:true})};
 }
 function finishInspectLeg(){
  if(!inspection)return;
  if(inspection.phase==='exiting'){
   const grab=inspection.grab;inspection.tween.kill();inspection=null;
   if(grab)preview.grabFinished();else{flow.resumeOrbit();preview.inspectFinished('group')}
  }else if(inspection.phase==='entering'){
   inspection.phase='inspect';inspection.first=false;inspection.faceTime=0;
   if(!inspection.grab)preview.inspectFinished('inspect');
  }
 }
 function advanceInspect(delta){
  const r=inspection;if(!r)return;
  if(r.phase!=='inspect'){
   r.elapsed=Math.min(r.duration,r.elapsed+delta);r.tween.time(r.elapsed/1000);
   if(r.elapsed>=r.duration)finishInspectLeg();
   return;
  }
  if(r.manual||motion.matches)return;
  if(r.idle>0){r.idle=Math.max(0,r.idle-delta);return}
  if(r.resume){r.resume.elapsed+=delta;if(r.resume.elapsed>=INSPECT.faceTurn){r.resume=null;r.faceTime=0}return}
  r.faceTime+=delta;
 }
 function inspectRotation(r,die){
  if(r.manual||r.idle>0)return r.rotation.clone();
  if(!r.order.length)return r.rotation.clone();
  if(r.resume)return r.resume.from.clone().slerp(die.faceQuats[r.order[0]],gsap.parseEase('sine.inOut')(Math.min(1,r.resume.elapsed/INSPECT.faceTurn)));
  const f=facePreviewAt(r.faceTime,r.order);
  return die.faceQuats[f.from].clone().slerp(die.faceQuats[f.to],f.mix);
 }
 function applyInspection(die,i,pose,quaternion){
  const r=inspection;
  let dim=1;
  if(r&&pose.visible){
   const hero=i===(r.grab?r.slot:physicalIndex(r.slot)),exiting=r.phase==='exiting',from=r.from[i];
   let target=pose,targetQ=quaternion,targetDim=1;
   if(!exiting){
    if(r.grab){
     if(hero&&from?.pose){
      const p=pose,factor=1-p.z/CAMERA_DISTANCE;
      const radius=Math.min(p.radius*GRAB.scale,Math.max(p.radius,(.50-Math.max(Math.abs(p.screenX),Math.abs(p.screenY)))*factor));
      target={...p,radius,screenRadius:radius/factor};
      targetQ=r.rotation;
     }else targetDim=GRAB.dim;
    }else if(hero){
     const sceneBox=sceneEl.getBoundingClientRect(),viewBox=sceneEl.parentElement.getBoundingClientRect();
     const fit=Math.min(1,viewBox.height/Math.max(1,sceneBox.height*.88));
     const z=1.1,radius=.255*fit;
     target={...pose,x:0,y:0,z,radius,screenX:0,screenY:0,screenRadius:radius/(1-z/CAMERA_DISTANCE),visible:true};
     targetQ=inspectRotation(r,die);
    }else{
     // A frozen logical slot on the rear ring, not the original foreground pose.
     // Seven fixed positions avoid shuffling the other five on each exchange.
     const rear=numeralOrbitPose((i===7?0:i)*6/7,0),z=-.6,factor=1-z/CAMERA_DISTANCE,radius=.045;
     target={...rear,x:rear.screenX*factor,y:-rear.screenY*factor,z,radius,screenRadius:radius/factor,visible:true};
     targetDim=INSPECT.dim;
    }
   }
   let mix=r.phase==='inspect'?1:r.clock.mix;
   if(!r.grab&&r.phase==='entering'&&!r.first&&r.previousSlot!==r.slot){
    const local=hero?Math.max(0,(mix-.35)/.65):i===physicalIndex(r.previousSlot)?Math.min(1,mix/.65):mix;
    mix=local*local*(3-2*local);
   }
   if(from?.pose&&from.quat){
    pose={...blendDicePose(from.pose,target,mix),visible:true};
    quaternion=from.quat.clone().slerp(targetQ,mix);
    dim=from.dim+(targetDim-from.dim)*mix;
   }else{pose=target;quaternion=targetQ;dim=targetDim}
   if(hero&&!exiting&&r.phase==='inspect'&&!r.manual&&r.idle===0)r.rotation=quaternion.clone();
  }
  if(die.inspectDim!==dim){
   die.inspectDim=dim;die.cast?.setInspectionDim(dim);
   die.el.style.opacity=String(dim);
   die.el.style.setProperty("--die-dim",String(1-dim));
  }
  return {pose,quaternion};
 }
 rendererControls.canInspect=()=>loaded&&!lost&&dice.every(d=>d.cast);
rendererControls.beginGrab=index=>{
  if(inspection||!rendererControls.canInspect()||!dice[index]?.object?.visible)return false;
  inspectLeg('entering',index,GRAB.enter,true,true);
  if(motion.matches||document.hidden){advanceInspect(GRAB.enter);positionFlow(true);render()}
  return true;
};
rendererControls.endGrab=()=>{
  if(!inspection?.grab||inspection.phase==='exiting')return;
  inspectLeg('exiting',inspection.slot,GRAB.exit,false,true);
  if(motion.matches||lost||document.hidden){advanceInspect(GRAB.exit);positionFlow(true);render()}
};
 rendererControls.beginInspect=slot=>{
  inspectedShape=preview.scrollState.shape;
  const first=!inspection;
  inspectLeg('entering',slot,first?INSPECT.enter:INSPECT.exchange,first);
  if(motion.matches||document.hidden){advanceInspect(inspection.duration);positionFlow(true);render()}
 };
 rendererControls.endInspect=()=>{
  if(!inspection){preview.inspectFinished('group');return}
  inspectLeg('exiting',inspection.slot,INSPECT.exit);
  if(motion.matches||lost||document.hidden){advanceInspect(inspection.duration);positionFlow(true);render()}
 };
 rendererControls.inspectHeroHit=(x,y)=>inspection&&rendererControls.pickRenderedDie(x,y)===physicalIndex(inspection.slot);
 rendererControls.startInspectRotation=()=>{
  if(inspection?.phase!=='inspect')return;
  inspection.rotation=dice[physicalIndex(inspection.slot)].object.quaternion.clone();
  inspection.manual=true;inspection.resume=null;
 };
 const yawAxis=new THREE.Vector3(0,1,0),pitchAxis=new THREE.Vector3(1,0,0);
 function rotateLocal(q,dx,dy){
  q.premultiply(new THREE.Quaternion().setFromAxisAngle(yawAxis,dx*.012))
   .premultiply(new THREE.Quaternion().setFromAxisAngle(pitchAxis,dy*.012)).normalize();
 }
 const numeralHero=()=>dice[physicalIndex(preview.focusIndex)];
 rendererControls.isNumeralHero=(x,y)=>rendererControls.pickRenderedDie(x,y)===physicalIndex(preview.focusIndex);
 rendererControls.startNumeralRotation=()=>{
  const state=preview.scrollState,die=numeralHero();
  if(state.numeralTransition!==1||state.fillerTransition!==0||!die?.object||swap?.nextFocus!==undefined)return false;
  manualFace={die,rotation:die.object.quaternion.clone(),active:true,idle:0,resume:0,order:die.faceOrder};
  return true;
 };
 rendererControls.rotateNumeral=(dx,dy)=>{
  if(!manualFace?.active)return;
  rotateLocal(manualFace.rotation,dx,dy);
  if(motion.matches){positionFlow(true);render()}
 };
 rendererControls.finishNumeralRotation=()=>{
  if(!manualFace?.active)return;
  const r=manualFace;r.active=false;r.idle=motion.matches?Infinity:INSPECT.idle;r.resume=0;
  r.order=nearestFace(r.die,r.rotation);faceTime=0;
 };
 function advanceNumeralFace(delta){
  const r=manualFace;
  if(!r){faceTime+=delta;return}
  if(r.active||motion.matches)return;
  if(r.idle>0){r.idle=Math.max(0,r.idle-delta);return}
  if(r.resume<INSPECT.faceTurn){r.resume=Math.min(INSPECT.faceTurn,r.resume+delta);return}
  faceTime+=delta;
 }
 rendererControls.rotateInspect=(dx,dy)=>{
  if(!inspection?.manual)return;
  rotateLocal(inspection.rotation,dx,dy);
  if(motion.matches){positionFlow(true);render()}
 };
 rendererControls.finishInspectRotation=()=>{
  if(!inspection?.manual)return;
  inspection.manual=false;
  if(motion.matches){inspection.idle=Infinity;return}
  const die=dice[physicalIndex(inspection.slot)];
  inspection.order=nearestFace(die,inspection.rotation);
  inspection.idle=INSPECT.idle;inspection.resume={from:inspection.rotation.clone(),elapsed:0};
 };
 function frameQuaternion(frame){
  const n=new THREE.Vector3(...frame.normal).normalize(),u=new THREE.Vector3(...frame.up);
  u.addScaledVector(n,-u.dot(n)).normalize();
  const r=new THREE.Vector3().crossVectors(u,n);
  return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(r,u,n)).invert();
 }
 function faceQuaternion(die){
  if(!die.faceOrder?.length)return null;
  const r=manualFace?.die===die?manualFace:null;
  if(r&&(r.active||r.idle>0))return r.rotation.clone();
  if(r&&r.resume<INSPECT.faceTurn)return r.rotation.clone().slerp(die.faceQuats[r.order[0]],gsap.parseEase('sine.inOut')(r.resume/INSPECT.faceTurn));
  const {from,to,mix}=facePreviewAt(faceTime,r?.order??die.faceOrder);
  return die.faceQuats[from].clone().slerp(die.faceQuats[to],mix);
 }
 rendererControls.beginNumeralChange=(nextFocus)=>{
  swap={elapsed:0,oldFocus:preview.focusIndex,nextFocus,poses:dice.map(d=>d.lastPose),quats:dice.map(d=>d.object?.quaternion.clone())};
  if(nextFocus!==undefined){faceTime=0;manualFace=null;}
 };
 function positionFlow(syncFallback=false){
  const state=preview.scrollState;
  if(state.fillerTransition>0&&fillerOffset===null)fillerOffset=flow.focusOffset(preview.focusIndex);
  if(state.fillerTransition===0)fillerOffset=null;
  const wrapped=flow.focusOffset(0);
  if(state.transition===0||state.transition===1||shapeOffset===null)shapeOffset=wrapped;
  else shapeOffset+=Math.atan2(Math.sin(wrapped-shapeOffset),Math.cos(wrapped-shapeOffset));
  const offset=shapeOffset*constructorFocusProgress(state);
  const p=swap?Math.min(1,swap.elapsed/1000):1;
  const eased=p*p*(3-2*p);
  dice.forEach((die,i)=>{
   const slot=i===7?0:i;
   const sample=flow.sample(slot,offset);
   const base=constructorDiePose(sample.pose,i,state);
   const target=numeralOrbitPose(preview.orbitSlots[slot],numeralTime);
   let pose=numeralStagePose(base,i,state,target);
   let quaternion=new THREE.Quaternion().fromArray(sample.quaternion);
   const isFocus=slot===preview.focusIndex&&pose.visible;
   if(isFocus&&state.numeralTransition>0){
    const face=faceQuaternion(die);
    if(face)quaternion.slerp(face,state.numeralTransition);
   }
   if(swap&&state.numeralTransition===1&&pose.visible&&swap.poses[i]?.visible){
    const focusExchange=swap.nextFocus!==undefined;
    const affected=focusExchange?(slot===swap.oldFocus||slot===swap.nextFocus):!isFocus;
    if(affected){
     pose={...(focusExchange?numeralSwapPose(swap.poses[i],pose,eased):pose),visible:true};
     if(focusExchange&&swap.quats[i])quaternion=swap.quats[i].clone().slerp(quaternion,eased);
    }
   }
   if(state.fillerTransition>0){
    const group=flow.sample(slot,fillerOffset??0);
    pose=fillerStagePose(pose,group.pose,i,state);
    quaternion.slerp(new THREE.Quaternion().fromArray(group.quaternion),state.fillerTransition);
   }
   ({pose,quaternion}=applyInspection(die,i,pose,quaternion));
   die.lastPose=pose;
   if(die.object){
    die.object.visible=pose.visible;
    die.object.userData.inspectionMask=[i+1,die.inspectDim??1];
    die.object.position.set(pose.x,pose.y,pose.z);
    die.object.scale.setScalar(Math.max(.00001,pose.radius));
    die.object.quaternion.copy(quaternion);
   }
   if(syncFallback||!die.object||die.el.dataset.loadState!=='ready'||performance.now()<die.loaderFadeUntil)preview.setFallback(die,pose);
  });
  // Only the front die reserves touch input; all other surfaces keep native panning.
  const hit=host.querySelector('.grab-hit');
  if(preview.grabReady()){
   const front=dice.reduce((best,d,i)=>d.lastPose?.visible&&(best<0||d.lastPose.screenRadius>dice[best].lastPose.screenRadius)?i:best,-1);
   if(front>=0){
    const p=dice[front].lastPose;
    hit.dataset.index=String(front);hit.style.left=(50+p.screenX*100)+'%';hit.style.top=(50+p.screenY*100)+'%';hit.style.width=p.screenRadius*200+'%';hit.hidden=false;
   }else hit.hidden=true;
  }else hit.hidden=true;
  const primary=dice[preview.focusIndex===0&&state.shape==='pyramid'?7:preview.focusIndex];
  if(state.stage==='numerals'&&primary?.faceOrder?.length){
   const f=facePreviewAt(faceTime,manualFace?.die===primary?manualFace.order:primary.faceOrder);
   host.dataset.face=primary.cast.faceFrames[f.mix>.5?f.to:f.from].label;
  }
 }
 const motion=window.matchMedia('(prefers-reduced-motion: reduce)');
 function syncMorphState(){
  if(preview.path!==flow.target)preview.reflectPath(flow.target);
  host.dataset.morphing=String(flow.transitioning);host.dataset.activeTrajectory=flow.current;
 }
 rendererControls.updatePath=()=>{flow.request(preview.path,!loaded||motion.matches||lost||document.hidden);syncMorphState();positionFlow(true);render()};
 syncMorphState();
 const render=(frameMs=0)=>{
  if(disposed||lost||document.hidden)return;
  if(lastStudio!==post.studio)setEnvironment(paintedShell);
  const state=preview.scrollState;
  const front=dice.filter(d=>d.lastPose?.visible).reduce((best,d)=>!best||d.lastPose.screenRadius>best.lastPose.screenRadius?d:best,null);
  const focal=inspection?dice[inspection.grab?inspection.slot:physicalIndex(inspection.slot)]:state.stage==='numerals'?numeralHero():front;
  const p=focal?.lastPose,focus=p?CAMERA_DISTANCE-p.z:CAMERA_DISTANCE;
  const range=Math.max(state.stage==='filler'?.34:.13,(p?.radius??.16)*1.3);
  post.render(focus,range,motion.matches,frameMs,Boolean(inspection));
  const numeralWeight=state.numeralTransition*(1-state.fillerTransition);
  const numeralArc=(numeralTime-previousNumeralTime)*2*Math.PI/32000;
  previousNumeralTime=numeralTime;
  publishAtmosphere(flow.phase,inspection?0:numeralArc*numeralWeight,motion.matches||!loaded);
  host.dataset.renderPipeline=post.supported&&post.settings.enabled?'cinematic':'original';
  for(const die of dice)if(die.cast&&die.el.dataset.loadState!=='ready')preview.setDieState(die,'ready');
 };
 rendererControls.updateConstructor=()=>{
  const state=preview.scrollState;
  if(inspection&&!inspection.grab&&inspection.slot===0&&inspectedShape!==state.shape){
   inspectedShape=state.shape;
   inspection.order=nearestFace(dice[physicalIndex(0)],inspection.rotation);
   inspection.faceTime=0;inspection.resume=null;
  }
  if(motion.matches||lost)swap=null;
  positionFlow(true);if(!loaded||motion.matches||lost)render();
 };
 rendererControls.focusGroupDie=(index,filler=false)=>{
  flow.focusDie(index,!loaded||motion.matches||lost||document.hidden,filler?(fillerOffset??0):0);
  if(filler)host.querySelector('.screen').dataset.fillerFocusDie=dice[index].shape;
  positionFlow(true);render();
 };
 rendererControls.readGroupDirection=()=>flow.direction;
 rendererControls.readGroupVelocity=()=>flow.velocity;
 rendererControls.stepGroupDie=(dir,filler=false)=>{
  const index=flow.stepGroup(dir,filler?(fillerOffset??0):0,!loaded||motion.matches||lost||document.hidden);
  if(filler)host.querySelector('.screen').dataset.fillerFocusDie=dice[index].shape;
  positionFlow(true);render();return index;
 };
 rendererControls.beginFillerReview=()=>{
  const index=flow.reviewFiller(fillerOffset??0,!loaded||motion.matches||lost||document.hidden);
  host.querySelector('.screen').dataset.fillerFocusDie=dice[index].shape;
  positionFlow(true);render();
 };
 const raycaster=new THREE.Raycaster();
 rendererControls.pickRenderedDie=(x,y)=>{
  if(lost||!loaded)return undefined;
  const b=renderer.domElement.getBoundingClientRect();
  raycaster.setFromCamera(new THREE.Vector2((x-b.left)/b.width*2-1,-((y-b.top)/b.height)*2+1),camera);
  const candidates=dice.filter(d=>d.object?.visible);
  world.updateMatrixWorld(true);
  const hits=raycaster.intersectObjects(candidates.map(d=>d.object),true);
  for(const h of hits){
   let node=h.object;
   while(node){
    const d=candidates.find(d=>d.object===node);
    if(d)return dice.indexOf(d);
    node=node.parent;
   }
  }
  return null;
 };
 rendererControls.pickNumeralDie=(x,y)=>{
  if(preview.scrollState.numeralTransition!==1||preview.scrollState.fillerTransition!==0)return;
  const index=rendererControls.pickRenderedDie(x,y);
  if(index!=null)preview.chooseFocus(index);
 };
 rendererControls.updateInk=ink=>{for(const die of dice)die.cast?.setInk(ink);render()};
 rendererControls.updateFiller=filler=>{for(const die of dice)die.cast?.setFoil(filler==='foil');render()};
 // Keep the last complete set visible while loading; discard stale requests.
 async function changeFont(font){
  const version=++fontRevision;
  const results=await Promise.all(dice.map(die=>loadFontModel(die,font).catch(error=>{
   console.warn('Could not load die',die.shape,font,error.message);return null;
  })));
  if(disposed||version!==fontRevision||results.some(cast=>!cast)){
   results.forEach(cast=>cast?.dispose());return;
  }
  dice.forEach((die,index)=>installCast(die,results[index]));
  if(inspection?.order)inspection.order=nearestFace(dice[inspection.grab?inspection.slot:physicalIndex(inspection.slot)],inspection.rotation);
  if(manualFace?.order)manualFace.order=nearestFace(manualFace.die,manualFace.rotation);
  publishModelState(font);positionFlow();render();
 }
 rendererControls.updateFont=font=>{if(loaded)void changeFont(font)};

 function setEnvironment(shell){
  if(!environment)return;
  lastStudio=post.studio;
  if(lastStudio&&!studioMap)studioMap=createStudioEnvironment(environment);
  const source=lastStudio?studioMap:environment,previous=world.environment;
  world.environment=colorRimLight(source,shell,lastStudio);previous?.dispose();
  world.environmentIntensity=lastStudio?TWIN_STRIPS.environmentIntensity:1;
  ambient.intensity=lastStudio?TWIN_STRIPS.fill:.95;
 }
 setEnvironment(activeShell);
 function resize(){const box=sceneEl.getBoundingClientRect();post.resize(box.width*1.12,box.height*1.12);render()}
 const observer=observeResize(resize);observer.observe(sceneEl);resize();
 removeRenderControls=mountRenderControls(post,render);
 // Shared pigment transition: .86s, sine.inOut.
 // One pigment clock for the group and both D4 variants; rapid scrolls retain the latest target.
 function commitPaint(shell){paint=null;paintedShell=shell;for(const die of dice)die.cast?.setShell(shell);setEnvironment(shell);host.dataset.paintShell=shell}
 function beginPaint(){if(paint||activeShell===paintedShell)return;if(!loaded||motion.matches||lost||document.hidden){commitPaint(activeShell);return}for(const die of dice)die.cast?.preparePaint(activeShell);paint={shell:activeShell,start:performance.now()}}
 function advancePaint(time){if(!paint){beginPaint();return}const t=Math.min(1,Math.max(0,(time-paint.start)/860)),value=(1-Math.cos(Math.PI*t))/2;for(const die of dice)if(die.cast)die.cast.paintProgress.value=value;if(t===1){commitPaint(paint.shell);beginPaint()}}
 rendererControls.updateCastColor=shell=>{if(shell===activeShell)return;activeShell=shell;if(!loaded||motion.matches||lost||document.hidden){commitPaint(shell);render();return}beginPaint()};
 host.dataset.paintShell=paintedShell;
 function schedule(){
  if(disposed)return;
  if(frame)cancelFrame(frame);frame=0;post.reset();
  if(!motion.matches&&manualFace?.idle===Infinity)manualFace.idle=INSPECT.idle;
  if(motion.matches||lost){
   if(inspection&&inspection.phase!=='inspect')advanceInspect(inspection.duration);
   if(lost){
    preview.cancelGrabPointer();
    if(inspection){
     const grab=inspection.grab;inspection.tween.kill();inspection=null;
     if(grab)preview.grabFinished();else preview.fallbackInspect();
    }
   }
   flow.cancelFocus();flow.request(preview.path,true);syncMorphState();positionFlow(true);
  }
  if((motion.matches||lost||document.hidden)&&(paint||paintedShell!==activeShell))commitPaint(activeShell);
  const active=!lost&&!motion.matches&&!document.hidden&&loaded;
  preview.setCanvasClock(active);
  if(active){last=0;frame=nextFrame(animate)}else{positionFlow(true);render()}
 }
 function animate(time){frame=0;if(lost||motion.matches||document.hidden||!loaded)return;frame=nextFrame(animate);
 const frameMs=last?time-last:0;last=time;
 const {state,delta}=preview.advanceScene(Math.min(frameMs,100),frameMs);
 const orbitWeight=Math.max(1-state.transition,state.fillerTransition);
 if(inspection){
  const r=inspection;
  if(r.grab){
   const weight=r.phase==='entering'?1-r.clock.mix:r.phase==='exiting'?r.clock.mix:0;
   if(weight>0)flow.advance(delta*weight,orbitWeight);
  }else if(r.first&&r.phase==='entering'){
   const brake=Math.min(1,r.elapsed/INSPECT.brake);
   flow.advance(delta*(1-gsap.parseEase('sine.inOut')(brake)),orbitWeight);
  }
  advanceInspect(delta);
 }else flow.advance(delta,orbitWeight);
 if(state.numeralTransition>0&&state.fillerTransition<1)numeralTime+=delta*flow.direction;
 if(swap){swap.elapsed+=delta;if(swap.elapsed>=1000)swap=null}
 if((!swap||swap.nextFocus===undefined)&&state.numeralTransition===1&&state.fillerTransition<1)advanceNumeralFace(delta);
 if((state.numeralTransition!==1||state.fillerTransition!==0)&&manualFace?.active)rendererControls.finishNumeralRotation();
 if(state.numeralTransition===0){faceTime=0;swap=null;manualFace=null}
 if(state.fillerTransition===1&&manualFace){manualFace=null;faceTime=0}
 syncMorphState();positionFlow();advancePaint(time);render(frameMs)}
 listen(renderer.domElement,'webglcontextlost',event=>{event.preventDefault();lost=true;positionFlow(true);renderer.domElement.hidden=true;for(const die of dice)preview.setDieState(die,'fallback');host.dataset.graphics='fallback';schedule()});
 listen(renderer.domElement,'webglcontextrestored',()=>{lost=false;renderer.domElement.hidden=false;host.dataset.graphics='cast';schedule()});
 listen(motion,'change',schedule);listen(document,'visibilitychange',schedule);
 async function loadFontModel(die,font){
  const form=die.variant??getDiceShapes(die.shape)[0].id;
  const model=getEngravedSetModel(die.shape,form,font);
  const config={shape:die.shape,shell:paintedShell,font};
  try{return await loadCastDie(config,assetBase,undefined,true,die.shapeModel,model)}
  catch(error){
   if(disposed||!model)throw error;
   console.warn('Engraving unavailable; using numeral atlas',model,error.message);
   return loadCastDie(config,assetBase,undefined,true,die.shapeModel,null);
  }
 }
 function installCast(die,cast){
  cast.setShell(paintedShell);
  if(paint){
   cast.preparePaint(paint.shell);
   cast.paintProgress.value=die.cast?.paintProgress.value??0;
  }
  cast.setInspectionDim(die.inspectDim??1);
  cast.setInk(preview.ink);
  cast.setFoil(preview.filler==='foil');
  const framed=frameSetModel(cast.scene);
  if(die.object){post.forgetTexture(die.cast.texture);die.object.clear();die.cast.dispose()}
  else{die.object=new THREE.Group();world.add(die.object)}
  die.object.add(framed);die.cast=cast;post.trackTexture(cast.texture);
  die.faceQuats=cast.faceFrames.map(frameQuaternion);die.faceOrder=facePreviewOrder(cast.faceFrames.map(f=>f.normal));
 }
 function publishModelState(font){
  host.dataset.graphics=dice.every(d=>d.cast)?'cast':'partial';
  host.dataset.modelsLoaded=String(dice.filter(d=>d.cast).length);
  host.dataset.engravedModels=String(dice.filter(d=>d.cast?.engraved).length);
  host.dataset.loadedFont=font;
 }
 const initialFont=preview.font;
 async function mount(die){try{
  const cast=await loadFontModel(die,initialFont);
  if(disposed){cast.dispose();return}
  installCast(die,cast);positionFlow();render();
 }catch(error){if(!disposed){preview.setDieState(die,'fallback');console.warn('Cast fallback',die.shape,error.message)}}}
 await mount(dice[5]);if(disposed)return;
 await Promise.all(dice.map((die,i)=>i===5?null:mount(die)));if(disposed)return;
 loaded=true;publishModelState(initialFont);
 if(paintedShell!==activeShell)commitPaint(activeShell);
 if(preview.font!==initialFont)void changeFont(preview.font);
 schedule();

}
}

 initializeConstructor(getConfiguration(),initialStage);
 // Retain existing developer diagnostics on this instance, never on window.
 Object.defineProperty(host,'constructorDiagnostics',{value:preview,configurable:true});
 void startRenderer().catch(error=>{
  if(disposed)return;
  disposeRendering();
  for(const key of Object.keys(rendererControls))delete rendererControls[key];
  preview.setCanvasClock(false);
  for(const die of dice)setDieState(die,'fallback');
  host.dataset.graphics='fallback';
  fallbackInspect();
  console.warn('Constructor scene fallback',error);
 });
 return {applyConfiguration:initializeConstructor,goToStage:scrollToStage,dispose};
 } catch(error){dispose();throw error}
}
