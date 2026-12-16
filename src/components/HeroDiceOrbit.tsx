'use client';

import { useEffect, useRef, useState } from 'react';
import { CAMERA_DISTANCE, CAMERA_HALF_SPAN, createDiceMotion, poseAt } from '@/lib/diceMotion';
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
        const [three, { HDRLoader }, { frameSetModel }, { loadCastDie }, { createStudioEnvironment, TWIN_STRIPS }, { colorRimLight }, { createDicePostprocessing }] = await Promise.all([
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
        renderer.domElement.setAttribute('aria-hidden', 'true');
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
        const render = (dt = 0) => {
          if (!ready) return;
          let focalDepth = CAMERA_DISTANCE, focalRange = .2, largest = -1;
          pivots.forEach((pivot, index) => {
            const { pose, quaternion } = motion.sample(index, initialPhase);
            pivot.position.set(pose.x, pose.y, pose.z);
            pivot.scale.setScalar(pose.radius);
            pivot.quaternion.fromArray(quaternion);
            if(pose.screenRadius>largest){largest=pose.screenRadius;focalDepth=CAMERA_DISTANCE-pose.z;focalRange=Math.max(.13,pose.radius*1.3);}
          });
          post.render(focalDepth, focalRange, reduced.matches, dt);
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
            if(dt) motion.advance(dt);
            last = now;
            render(dt);
          }
          frame = requestAnimationFrame(tick);
        };
        const schedule = () => {
          if (disposed || !ready || reduced.matches || document.hidden || !inView) stop();
          else if (!frame) frame = requestAnimationFrame(tick);
        };
        const size = new ResizeObserver(resize); size.observe(renderer.domElement);
        const visibility = new IntersectionObserver(([entry]) => { inView = entry.isIntersecting; schedule(); });
        visibility.observe(host);
        const lost = (event: Event) => { event.preventDefault(); fail(); };
        renderer.domElement.addEventListener('webglcontextlost', lost);
        reduced.addEventListener('change', schedule);
        document.addEventListener('visibilitychange', schedule);
        cleanup = () => {
          if (repaint.current === updateMaterials) repaint.current = null;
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
          casts.push(cast);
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

  return <div ref={root} className={styles.orbit} data-dice-viewer="" data-hero-orbit={path}
    data-model={getSetModel('d20', configuration)} data-state={state} aria-busy={state === 'loading'}>
    <DiceLoader active={state === 'loading'} />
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
