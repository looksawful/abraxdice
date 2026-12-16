'use client';

import { useEffect, useRef, useState, type TouchEvent } from 'react';
import Link from 'next/link';
import { XMarkIcon } from '@heroicons/react/24/outline';
import { heroInspectionActions, isHeroInspectorSwipeDown } from '@/lib/heroInspection';
import { productCopy } from '@/content/shop';
import { CAMERA_DISTANCE, CAMERA_HALF_SPAN, createDiceMotion, poseAt, createInspectTap, inspectNeighbor, inspectionPose, blendDicePose, INSPECT, GRAB, facePreviewOrder, facePreviewAt, type DicePose } from '@/lib/diceMotion';
import type { Quaternion } from 'three';
import { inspectDetails, sceneCopy } from '@/content/constructor';
import InspectorMedia from './InspectorMedia';
import { bodyColors, getEngravedSetModel, getSetModel, setThumbnail, type SetConfiguration } from '@/lib/setPrototype';
import DiceLoader from './DiceLoader';
import { createAtmosphereClock } from '@/lib/grainient';
import styles from './HeroDiceOrbit.module.css';

const order = ['d4', 'd6', 'd8', 'd12', 'd10', 'd20', 'd%'] as const;
const path = 'ribbon';
const initialPhase = .34;
const base = process.env.NEXT_PUBLIC_BASE_PATH || '';

export default function HeroDiceOrbit({ configuration, color }: { configuration: SetConfiguration; color: string }) {
  const root = useRef<HTMLDivElement>(null);
  const closeInspection = useRef<(() => void) | null>(null);
  const dismissTouch = useRef<{ id: number; x: number; y: number; area: HTMLElement } | null>(null);
  const startDismissTouch = (event: TouchEvent<HTMLElement>) => {
    dismissTouch.current = null;
    if (event.touches.length !== 1 || event.currentTarget.scrollTop > 1 || (event.target instanceof Element && event.target.closest('dialog[open]'))) return;
    const touch = event.touches[0];
    dismissTouch.current = { id: touch.identifier, x: touch.clientX, y: touch.clientY, area: event.currentTarget };
  };
  const endDismissTouch = (event: TouchEvent<HTMLElement>) => {
    const start = dismissTouch.current;
    dismissTouch.current = null;
    if (!start || start.area !== event.currentTarget || start.area.scrollTop > 1 || event.touches.length) return;
    const touch = Array.from(event.changedTouches).find(candidate => candidate.identifier === start.id);
    if (touch && isHeroInspectorSwipeDown(touch.clientX - start.x, touch.clientY - start.y)) closeInspection.current?.();
  };
  const dismissTouchHandlers = {
    onTouchStart: startDismissTouch,
    onTouchEnd: endDismissTouch,
    onTouchCancel: () => { dismissTouch.current = null; },
  };
  const [inspected, setInspected] = useState<(typeof order)[number] | null>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'fallback'>('loading');
  const models = order.map(type => getSetModel(type, configuration)).join(' ');
  const { numeralColor, bodyColor, numeralFont } = configuration.style;
  const appearance = useRef({ color, bodyColor, numeralColor });
  const repaint = useRef<(() => void) | null>(null);
  useEffect(() => {
    appearance.current = { color, bodyColor, numeralColor };
    repaint.current?.();
  }, [bodyColor, color, numeralColor]);

  useEffect(() => {
    const host = root.current;
    if (!host) return;
    let disposed = false;
    let cleanup = () => {};
    setState('loading');
    const fail = () => {
      if (disposed) return;
      disposed = true;
      window.clearTimeout(timeout);
      cleanup();
      setState('fallback');
    };
    const timeout = window.setTimeout(fail, 15000);
    void (async () => {
      try {
        const [three, { HDRLoader }, { frameSetModel, frameQuaternion, rotateLocal }, { loadCastDie }, { createStudioEnvironment, TWIN_STRIPS }, { colorRimLight }, { createDicePostprocessing }] = await Promise.all([
          import('three'), import('three/addons/loaders/HDRLoader.js'), import('@/lib/setPreview'),
          import('@/lib/castDice'), import('@/lib/studioEnvironment'), import('@/lib/rimLight'), import('@/lib/dicePostprocessing'),
        ]);
        if (disposed) return;
        const motion = createDiceMotion(path, progress => progress);
        const publishAtmosphere = createAtmosphereClock(host.closest(".hero-split") ?? host);
        const scene = new three.Scene();
        const fov = 2 * Math.atan(CAMERA_HALF_SPAN / CAMERA_DISTANCE) * 180 / Math.PI;
        const camera = new three.PerspectiveCamera(fov, 1, .1, 10);
        camera.position.z = CAMERA_DISTANCE;
        const renderer = new three.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'low-power' });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
        renderer.toneMapping = three.ACESFilmicToneMapping;
        renderer.toneMappingExposure = .76;
        // Intentional 30 Hz orbit; adapt against its own frame budget.
        const post = createDicePostprocessing(renderer, scene, camera, .76, 1000/30);
        post.settings.distance = false;
        const canvas = renderer.domElement;
        canvas.tabIndex = 0;
        canvas.setAttribute('role','group');
        canvas.setAttribute('aria-label',sceneCopy.colorScene+'. Двойной клик или Enter: изучить кубик. Удержание: вращение.');
        let selected = 5;
        host.dataset.inspect = 'group';
        host.dataset.grab = 'false';
        host.append(renderer.domElement);
        scene.add(new three.HemisphereLight(0xffffff, 0xb9b2ad, TWIN_STRIPS.fill));
        scene.environmentIntensity = TWIN_STRIPS.environmentIntensity;
        const pivots: InstanceType<typeof three.Group>[] = [];
        const casts: Awaited<ReturnType<typeof loadCastDie>>[] = [];
        let environment: InstanceType<typeof three.DataTexture> | null = null;
        let studio: InstanceType<typeof three.DataTexture> | null = null;
        let paintedShell: string | null = null;
        const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
        let frame = 0, last = 0, ready = false, inView = true;
        const poses:DicePose[]=[],dims:number[]=[];
        const faces:{quats:Quaternion[];order:number[]}[]=[];
        type Snapshot={pose:DicePose;quat:Quaternion;dim:number};
        type Inspection={
          index:number;grab:boolean;phase:'entering'|'inspect'|'exiting';
          from:Snapshot[];elapsed:number;duration:number;first:boolean;previous:number;
          rotation:Quaternion;manual:boolean;idle:number;faceTime:number;faceOrder:number[];
          resume:Quaternion|null;
        };
        let inspection:Inspection|null=null;
        const ease=(p:number)=>(1-Math.cos(Math.PI*Math.min(1,Math.max(0,p))))/2;
        const nearest=(index:number,q:Quaternion)=>{
          const f=faces[index],o=f.order;
          if(!o.length)return [];
          const best=o.reduce((a,b)=>Math.abs(f.quats[b].dot(q))>Math.abs(f.quats[a].dot(q))?b:a);
          return [...o.slice(o.indexOf(best)),...o.slice(0,o.indexOf(best))];
        };
        let tap=createInspectTap();
        const finishLeg=()=>{
          const r=inspection;if(!r)return;
          if(r.phase==='exiting'){
            inspection=null;host.dataset.inspect='group';host.dataset.grab='false';tap=createInspectTap();
            if(!r.grab){motion.resumeOrbit();setInspected(null);canvas.focus({preventScroll:true});}
            canvas.setAttribute('aria-label',sceneCopy.colorScene+'. Enter: изучить кубик.');
          }else if(r.phase==='entering'){
            r.phase='inspect';r.first=false;r.faceTime=0;
            if(!r.grab){host.dataset.inspect='inspect';canvas.setAttribute('aria-label',sceneCopy.inspectScene);}
          }
        };
        const leg=(index:number,grab:boolean,exiting=false)=>{
          const first=!inspection,previous=inspection?.index??index;
          const rotation=pivots[index].quaternion.clone();
          inspection={index,grab,phase:exiting?'exiting':'entering',
            from:pivots.map((p,i)=>({pose:poses[i],quat:p.quaternion.clone(),dim:dims[i]??1})),
            elapsed:0,duration:grab?(exiting?GRAB.exit:GRAB.enter):(exiting?INSPECT.exit:first?INSPECT.enter:INSPECT.exchange),
            first,previous,rotation,manual:grab&&!exiting,idle:0,faceTime:0,faceOrder:nearest(index,rotation),resume:null};
          if(!exiting){selected=index;host.dataset.focusDie=order[index];}
          if(grab)host.dataset.grab='true';
          else{
            host.dataset.inspect=exiting?'exiting':'entering';
            if(!exiting)setInspected(order[index]);
          }
          if(reduced.matches){
            inspection.elapsed=inspection.duration;render();finishLeg();render();
          }else render();
        };
        const openInspection=(index:number)=>{
          if(!ready||inspection?.grab||inspection?.phase==='exiting'||inspection?.index===index)return;
          leg(index,false);
        };
        const close=()=>{if(inspection&&!inspection.grab&&inspection.phase!=='exiting')leg(inspection.index,false,true);};
        closeInspection.current=close;
        const advanceInspection=(dt:number)=>{
          const r=inspection;if(!r){motion.advance(dt);return;}
          if(r.phase!=='inspect'){
            if(r.grab){
              const weight=r.phase==='entering'?1-ease(r.elapsed/r.duration):ease(r.elapsed/r.duration);
              if(weight>0)motion.advance(dt*weight);
            }else if(r.first&&r.phase==='entering')motion.advance(dt*(1-ease(r.elapsed/INSPECT.brake)));
            r.elapsed=Math.min(r.duration,r.elapsed+dt);
            if(r.elapsed>=r.duration){render();finishLeg();}
          }else if(!r.manual&&!reduced.matches){
            if(r.idle>0)r.idle=Math.max(0,r.idle-dt);
            else {r.faceTime+=dt;if(r.resume&&r.faceTime>=INSPECT.faceTurn){r.resume=null;r.faceTime=0;}}
          }
        };
        const render = (dt = 0) => {
          if (!ready) return;
          let focalDepth = CAMERA_DISTANCE, focalRange = .2, largest = -1;
          pivots.forEach((pivot, index) => {
            const sample=motion.sample(index,initialPhase);
            let pose=sample.pose,quat=new three.Quaternion().fromArray(sample.quaternion),dim=1;
            const r=inspection;
            if(r){
              const active=index===r.index,exiting=r.phase==='exiting',from=r.from[index];
              let target=pose,targetQ=quat,targetDim=1;
              if(!exiting){
                target=inspectionPose(pose,index,r.index,r.grab);
                if(!active)targetDim=r.grab?GRAB.dim:INSPECT.dim;
                else if(r.grab||r.manual||r.idle>0||!r.faceOrder.length)targetQ=r.rotation;
                else if(r.resume)targetQ=r.resume.clone().slerp(faces[index].quats[r.faceOrder[0]],ease(r.faceTime/INSPECT.faceTurn));
                else{
                  const f=facePreviewAt(r.faceTime,r.faceOrder);
                  targetQ=faces[index].quats[f.from].clone().slerp(faces[index].quats[f.to],f.mix);
                }
              }
              let mix=r.phase==='inspect'?1:ease(r.elapsed/r.duration);
              if(!r.grab&&r.phase==='entering'&&!r.first&&r.previous!==r.index){
                const local=active?Math.max(0,(mix-.35)/.65):index===r.previous?Math.min(1,mix/.65):mix;
                mix=local*local*(3-2*local);
              }
              pose=blendDicePose(from.pose,target,mix);quat=from.quat.clone().slerp(targetQ,mix);
              dim=from.dim+(targetDim-from.dim)*mix;
            }
            pivot.position.set(pose.x, pose.y, pose.z);
            pivot.scale.setScalar(pose.radius);
            pivot.quaternion.copy(quat);
            poses[index]=pose;
            if(dims[index]!==dim){dims[index]=dim;casts[index].setInspectionDim(dim);}
            if(pose.screenRadius>largest){largest=pose.screenRadius;focalDepth=CAMERA_DISTANCE-pose.z;focalRange=Math.max(.13,pose.radius*1.3);}
          });
          post.render(focalDepth, focalRange, reduced.matches, dt, Boolean(inspection));
          publishAtmosphere(motion.phase, 0, reduced.matches);
        };
        const updateMaterials = () => {
          const { bodyColor, numeralColor } = appearance.current;
          const shell = bodyColors.find(choice => choice.id === bodyColor)!.shell;
          casts.forEach(cast => { cast.setShell(shell); cast.setInk(numeralColor); });
          if (studio && paintedShell !== shell) {
            const previous = scene.environment;
            scene.environment = colorRimLight(studio, shell);
            previous?.dispose();
            paintedShell = shell;
          }
          render();
        };
        repaint.current = updateMaterials;
        updateMaterials();
        const resize = () => {
          const side = Math.max(1, renderer.domElement.clientWidth);
          post.resize(side, side);
          render();
        };
        const stop = () => { cancelAnimationFrame(frame); frame = 0; last = 0; };
        const tick = (now: number) => {
          frame = 0;
          if (disposed || reduced.matches || document.hidden || !inView) return;
          if (!last || now - last >= 1000 / 30 - 2) {
            const dt=last?Math.min(now-last,80):0;
            if(dt) advanceInspection(dt);
            last = now;
            render(dt);
          }
          frame = requestAnimationFrame(tick);
        };
        const schedule = () => {
          if(reduced.matches&&inspection&&inspection.phase!=='inspect'){
            inspection.elapsed=inspection.duration;render();finishLeg();render();
          }
          if (disposed || !ready || reduced.matches || document.hidden || !inView) stop();
          else if (!frame) frame = requestAnimationFrame(tick);
        };
        const raycaster=new three.Raycaster();
        const hit=(x:number,y:number)=>{
          if(!ready)return null;
          const b=canvas.getBoundingClientRect();
          raycaster.setFromCamera(new three.Vector2((x-b.left)/b.width*2-1,-((y-b.top)/b.height)*2+1),camera);
          scene.updateMatrixWorld(true);
          for(const h of raycaster.intersectObjects(pivots,true)){
            for(let node:typeof h.object|null=h.object;node;node=node.parent){
              const index=pivots.indexOf(node as typeof pivots[number]);if(index>=0)return index;
            }
          }
          return null;
        };
        const focus=(index:number)=>{
          selected=index;host.dataset.focusDie=order[index];
          motion.focusDie(index,reduced.matches,initialPhase);render();
        };
        const abort=new AbortController();
        const listen=(target:EventTarget,type:string,fn:EventListener)=>target.addEventListener(type,fn,{signal:abort.signal});
        type Pointer={id:number;index:number|null;x:number;y:number;lastX:number;lastY:number;time:number;timer:number;moved:boolean;held:boolean;manual:boolean;dismissing:boolean};
        let pointer:Pointer|null=null;
        const end=(e?:PointerEvent)=>{
          const d=pointer;if(!d||(e&&e.pointerId!==d.id))return;
          pointer=null;window.clearTimeout(d.timer);
          if(canvas.hasPointerCapture(d.id))canvas.releasePointerCapture(d.id);
          const r=inspection;
          if(d.held&&r?.grab){leg(r.index,true,true);return;}
          if(d.dismissing){
            if(e?.type==='pointerup'&&r?.phase==='inspect'&&!r.grab&&isHeroInspectorSwipeDown(e.clientX-d.x,e.clientY-d.y))close();
            return;
          }
          if(d.manual&&r){r.manual=false;r.idle=reduced.matches?Infinity:INSPECT.idle;r.faceOrder=nearest(r.index,r.rotation);r.resume=r.rotation.clone();r.faceTime=0;return;}
          if(e?.type!=='pointerup')return;
          const dx=e.clientX-d.x,dy=e.clientY-d.y;
          if(d.moved||Math.hypot(dx,dy)>=8){
            if(Math.abs(dx)>36&&Math.abs(dx)>Math.abs(dy)){
              tap=createInspectTap();
              if(r&&!r.grab)openInspection(inspectNeighbor(r.index,dx<0?1:-1));
              else{selected=motion.stepGroup(dx<0?1:-1,initialPhase,reduced.matches);host.dataset.focusDie=order[selected];render();}
            }
            return;
          }
          if(r)return;
          const action=tap(d.index,d.time,d.x,d.y);
          if(action?.kind==='focus')focus(action.index);
          if(action?.kind==='inspect')openInspection(action.index);
        };
        listen(canvas,'pointerdown',event=>{
          const e=event as PointerEvent;
          if(!e.isPrimary){end();return;}
          if(!ready||e.button!==0||pointer||inspection?.phase==='exiting')return;
          const index=hit(e.clientX,e.clientY);
          const d:Pointer={id:e.pointerId,index,x:e.clientX,y:e.clientY,lastX:e.clientX,lastY:e.clientY,time:e.timeStamp,timer:0,moved:false,held:false,manual:false,dismissing:false};
          pointer=d;canvas.setPointerCapture(d.id);
          if(!inspection&&index!==null)d.timer=window.setTimeout(()=>{
            if(pointer!==d||d.moved||inspection)return;
            d.held=true;tap=createInspectTap();leg(index,true);
          },GRAB.delay);
        });
        listen(canvas,'pointermove',event=>{
          const e=event as PointerEvent,d=pointer;if(!d||e.pointerId!==d.id)return;
          if(!d.moved&&Math.hypot(e.clientX-d.x,e.clientY-d.y)>7){
            d.moved=true;window.clearTimeout(d.timer);
            const r=inspection;
            if(r&&!r.grab&&r.phase==='inspect'&&e.pointerType==='touch'&&isHeroInspectorSwipeDown(e.clientX-d.x,e.clientY-d.y,8)){
              d.dismissing=true;
            }else if(r&&!r.grab&&r.phase==='inspect'&&d.index===r.index){
              d.manual=true;r.manual=true;r.rotation=pivots[r.index].quaternion.clone();r.resume=null;
            }
          }
          if((d.held||d.manual)&&inspection){
            rotateLocal(inspection.rotation,e.clientX-d.lastX,e.clientY-d.lastY);
            if(reduced.matches)render();
          }
          d.lastX=e.clientX;d.lastY=e.clientY;
        });
        for(const type of ['pointerup','pointercancel','lostpointercapture'])listen(canvas,type,e=>end(e as PointerEvent));
        listen(canvas,'contextmenu',e=>{if(pointer?.held||inspection?.grab)e.preventDefault();});
        listen(window,'blur',()=>end());
        listen(document,'visibilitychange',()=>{if(document.hidden)end();});
        listen(window,'keydown',event=>{
          const e=event as KeyboardEvent;
          if(e.key!=='Escape'||e.defaultPrevented||!inspection||document.querySelector('dialog:modal'))return;
          e.preventDefault();
          if(inspection.grab)end();else close();
        });
        listen(host,'keydown',event=>{
          const e=event as KeyboardEvent;
          if(e.target!==canvas)return;
          if(e.key==='Enter'||e.key===' '){e.preventDefault();openInspection(selected);}
          else if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
            e.preventDefault();const dir=e.key==='ArrowRight'?1:-1;
            if(inspection&&!inspection.grab)openInspection(inspectNeighbor(inspection.index,dir));
            else if(!inspection){selected=motion.stepGroup(dir,initialPhase,reduced.matches);host.dataset.focusDie=order[selected];render();}
          }
        });
        const size = new ResizeObserver(resize); size.observe(renderer.domElement);
        const visibility = new IntersectionObserver(([entry]) => { inView = entry.isIntersecting; schedule(); });
        visibility.observe(host);
        const lost = (event: Event) => { event.preventDefault(); fail(); };
        renderer.domElement.addEventListener('webglcontextlost', lost);
        reduced.addEventListener('change', schedule);
        document.addEventListener('visibilitychange', schedule);
        cleanup = () => {
          if (repaint.current === updateMaterials) repaint.current = null;
          abort.abort();window.clearTimeout(pointer?.timer);
          if(closeInspection.current===close)closeInspection.current=null;
          setInspected(null);
          stop(); size.disconnect(); visibility.disconnect();
          reduced.removeEventListener('change', schedule);
          document.removeEventListener('visibilitychange', schedule);
          renderer.domElement.removeEventListener('webglcontextlost', lost);
          casts.forEach(cast => cast.dispose());
          scene.environment?.dispose(); studio?.dispose(); environment?.dispose();
          post.dispose(); renderer.dispose(); renderer.domElement.remove();
        };
        const hdr = await new HDRLoader().loadAsync(base + '/environments/catalog-rim.hdr');
        if (disposed) { hdr.dispose(); return; }
        environment = hdr;
        studio = createStudioEnvironment(hdr);
        updateMaterials();
        await Promise.all(models.split(' ').map(async (model, index) => {
          const shape = order[index];
          const shapeModel = shape === 'd4' ? (model === 'd4-3' ? 'd4-3' : 'd4-1') : undefined;
          const engraved = getEngravedSetModel(shape, configuration.forms[shape], numeralFont);
          const shell = bodyColors.find(choice => choice.id === appearance.current.bodyColor)!.shell;
          const config = { shape, shell, font: numeralFont };
          let cast;
          try { cast = await loadCastDie(config, base, undefined, false, shapeModel, engraved); }
          catch (error) {
            if (disposed || !engraved) throw error;
            cast = await loadCastDie(config, base, undefined, false, shapeModel, null);
          }
          if (disposed) { cast.dispose(); return; }
          casts[index]=cast;
          faces[index]={quats:cast.faceFrames.map(frameQuaternion),order:facePreviewOrder(cast.faceFrames.map(f=>f.normal))};
          cast.setShell(bodyColors.find(choice => choice.id === appearance.current.bodyColor)!.shell);
          cast.setInk(appearance.current.numeralColor);
          const pivot = new three.Group();
          pivot.add(frameSetModel(cast.scene));
          pivots[index] = pivot;
          scene.add(pivot);
        }));
        if (disposed) return;
        window.clearTimeout(timeout);
        ready = true; resize(); setState('ready'); schedule();
      } catch {
        fail();
      }
    })();
    return () => { window.clearTimeout(timeout); if (!disposed) { disposed = true; cleanup(); } };
  }, [models, numeralFont]);

  const actions = inspected ? heroInspectionActions(configuration, inspected) : null;
  return <div ref={root} className={styles.orbit} data-dice-viewer="" data-hero-orbit={path}
    data-model={getSetModel('d20', configuration)} data-state={state} aria-busy={state === 'loading'}>
    <DiceLoader active={state === 'loading'} />
    {inspected && actions && <div className={styles.inspector} data-hero-inspector={inspected}>
      <header className={styles.inspectToolbar} {...dismissTouchHandlers}>
        <button type="button" className={styles.inspectClose} aria-label={sceneCopy.inspectClose} onClick={()=>closeInspection.current?.()}>
          <XMarkIcon aria-hidden="true" />
        </button>
      </header>
      <div className={styles.inspectInfo} {...dismissTouchHandlers}>
        <InspectorMedia layout="photo-reel" key={inspected} configuration={configuration} diceType={inspected}
          heading={inspected.toUpperCase()} description={inspectDetails[inspected].description} actions={<>
            <Link href={actions.build} className={'button ' + styles.inspectBuild} data-inspect-build="">{productCopy.inspectorBuild}</Link>
            <Link href={actions.readySet ? '/product?item=' + encodeURIComponent(actions.readySet.id) : '/catalog'}
              className={'button ' + styles.inspectBuy} data-inspect-buy="">{actions.readySet ? productCopy.inspectorBuy : productCopy.inspectorCatalog}</Link>
          </>} />
      </div>
    </div>}
    {state === 'fallback' && <div className={styles.still} aria-hidden="true">
      {order.map((type, index) => {
        const { screenX, screenY, screenRadius, z } = poseAt(path, initialPhase, index);
        return <img key={type} alt="" src={base + setThumbnail(type, configuration)} decoding="async" style={{
          left: (50 + 50 * screenX / CAMERA_HALF_SPAN) + '%', top: (50 + 50 * screenY / CAMERA_HALF_SPAN) + '%',
          width: (100 * screenRadius / CAMERA_HALF_SPAN) + '%', zIndex: Math.round(100 + 50 * z),
        }} />;
      })}
    </div>}
  </div>;
}
