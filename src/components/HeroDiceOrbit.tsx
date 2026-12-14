'use client';

import { useEffect, useRef, useState } from 'react';
import { CAMERA_DISTANCE, CAMERA_HALF_SPAN, createDiceMotion, poseAt } from '@/lib/diceMotion';
import { getSetModel, setThumbnail, type SetConfiguration } from '@/lib/setPrototype';
import DiceLoader from './DiceLoader';
import styles from './HeroDiceOrbit.module.css';

const order = ['d4', 'd6', 'd8', 'd12', 'd10', 'd20', 'd%'] as const;
const path = 'ribbon';
const initialPhase = .34;
const base = process.env.NEXT_PUBLIC_BASE_PATH || '';

export default function HeroDiceOrbit({ configuration, color }: { configuration: SetConfiguration; color: string }) {
  const root = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'fallback'>('loading');
  const models = order.map(type => getSetModel(type, configuration)).join(' ');
  const { numeralColor, bodyColor } = configuration.style;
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
        const [three, { GLTFLoader }, { frameSetModel, numeralPaint }] = await Promise.all([
          import('three'), import('three/addons/loaders/GLTFLoader.js'), import('@/lib/setPreview'),
        ]);
        if (disposed) return;
        const motion = createDiceMotion(path, progress => progress);
        const scene = new three.Scene();
        const fov = 2 * Math.atan(CAMERA_HALF_SPAN / CAMERA_DISTANCE) * 180 / Math.PI;
        const camera = new three.PerspectiveCamera(fov, 1, .1, 10);
        camera.position.z = CAMERA_DISTANCE;
        const renderer = new three.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'low-power' });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
        renderer.toneMapping = three.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 1.2;
        renderer.domElement.setAttribute('aria-hidden', 'true');
        host.append(renderer.domElement);
        const body = new three.MeshPhysicalMaterial();
        const paint = new three.MeshStandardMaterial({ metalness: .35, roughness: .42 });
        scene.add(new three.HemisphereLight(0xffffff, 0x77727c, 2));
        const key = new three.DirectionalLight(0xffffff, 2.4); key.position.set(3, 5, 7); scene.add(key);
        const rim = new three.DirectionalLight(0xd8e5ff, 2.4); rim.position.set(-5, 2, -2); scene.add(rim);
        const pivots: InstanceType<typeof three.Group>[] = [];
        const geometries = new Set<InstanceType<typeof three.BufferGeometry>>();
        const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
        let frame = 0, last = 0, ready = false, inView = true;
        const render = () => {
          if (!ready) return;
          pivots.forEach((pivot, index) => {
            const { pose, quaternion } = motion.sample(index, initialPhase);
            pivot.position.set(pose.x, pose.y, pose.z);
            pivot.scale.setScalar(pose.radius);
            pivot.quaternion.fromArray(quaternion);
          });
          renderer.render(scene, camera);
        };
        const updateMaterials = () => {
          const { color, bodyColor, numeralColor } = appearance.current;
          body.color.set(color);
          body.roughness = bodyColor === 'clear' ? .3 : .42;
          paint.color.set(numeralPaint[numeralColor][bodyColor === 'clear' ? 'clear' : 'standard']);
          render();
        };
        repaint.current = updateMaterials;
        updateMaterials();
        const resize = () => {
          const side = Math.max(1, renderer.domElement.clientWidth);
          renderer.setSize(side, side, false);
          render();
        };
        const stop = () => { cancelAnimationFrame(frame); frame = 0; last = 0; };
        const tick = (now: number) => {
          frame = 0;
          if (disposed || reduced.matches || document.hidden || !inView) return;
          if (!last || now - last >= 1000 / 30 - 2) {
            if (last) motion.advance(Math.min(now - last, 80));
            last = now;
            render();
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
          geometries.forEach(geometry => geometry.dispose());
          body.dispose(); paint.dispose(); renderer.dispose(); renderer.domElement.remove();
        };
        const loader = new GLTFLoader();
        await Promise.all(models.split(' ').map(async (model, index) => {
          const asset = await loader.loadAsync(base + '/models/set-prototype/' + model + '.glb');
          const materials = new Set<InstanceType<typeof three.Material>>();
          asset.scene.traverse(node => {
            if (!(node instanceof three.Mesh)) return;
            if (disposed) node.geometry.dispose(); else geometries.add(node.geometry);
            const parts = Array.isArray(node.material) ? node.material : [node.material];
            parts.forEach(part => materials.add(part));
            if (!disposed) node.material = parts[0].name.startsWith('Engraving') ? paint : body;
          });
          materials.forEach(material => material.dispose());
          if (disposed) return;
          const pivot = new three.Group();
          pivot.add(frameSetModel(asset.scene));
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
  }, [models]);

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
