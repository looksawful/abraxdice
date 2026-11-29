'use client';

import { useEffect, useRef, useState } from 'react';
import styles from './SetConfiguratorPrototype.module.css';

export default function PrototypeDie({ model, color, ink, fallback, label }: { model: string; color: string; ink: 'gold' | 'silver'; fallback: string; label: string }) {
  const hostRef = useRef<HTMLDivElement>(null);
  const colorRef = useRef(color);
  const inkRef = useRef(ink);
  const recolor = useRef<((next: string, paint: 'gold' | 'silver') => void) | undefined>(undefined);
  const [state, setState] = useState<'loading' | 'ready' | 'fallback'>('loading');
  colorRef.current = color;
  inkRef.current = ink;
  useEffect(() => { recolor.current?.(color, ink); }, [color, ink]);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    let disposed = false;
    let cleanup: (() => void) | undefined;
    setState('loading');
    void (async () => {
      try {
        const [THREE, { GLTFLoader }, { OrbitControls }, { frameSetModel, fitSetCamera }] = await Promise.all([
          import('three'), import('three/addons/loaders/GLTFLoader.js'), import('three/addons/controls/OrbitControls.js'), import('@/lib/setPreview'),
        ]);
        if (disposed) return;
        const scene = new THREE.Scene();
        const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100);
        let frameFit = fitSetCamera(1);
        camera.position.set(0, 0, frameFit.distance);
        const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'low-power' });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
        renderer.setClearColor(0x000000, 0);
        renderer.outputColorSpace = THREE.SRGBColorSpace;
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 1.2;
        renderer.domElement.setAttribute('aria-hidden', 'true');
        host.append(renderer.domElement);
        const controls = new OrbitControls(camera, renderer.domElement);
        controls.enablePan = false; controls.enableDamping = false;
        renderer.domElement.style.touchAction = 'none';
        const group = new THREE.Group(); group.rotation.set(-0.28, 0.5, 0.05); scene.add(group);
        scene.add(new THREE.HemisphereLight(0xffffff, 0x77727c, 2));
        const key = new THREE.DirectionalLight(0xffffff, 2.4); key.position.set(3, 5, 7); scene.add(key);
        const rim = new THREE.DirectionalLight(0xd8e5ff, 2.4); rim.position.set(-5, 2, -2); scene.add(rim);
        const body = new THREE.MeshPhysicalMaterial({ color: colorRef.current, metalness: 0, roughness: 0.72 });
        const paint = new THREE.MeshStandardMaterial({ color: inkRef.current === 'gold' ? '#dfb572' : '#c4c8ce', metalness: 0.35, roughness: 0.42 });
        let frame = 0, last = 0, manual = false;
        const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
        const render = () => renderer.render(scene, camera);
        const resize = () => {
          const width = host.clientWidth || 1, height = host.clientHeight || 1;
          const zoomRatio = camera.position.length() / frameFit.distance;
          renderer.setSize(width, height, false); camera.aspect = width / height;
          frameFit = fitSetCamera(camera.aspect);
          controls.minDistance = frameFit.minDistance; controls.maxDistance = frameFit.maxDistance;
          camera.position.setLength(THREE.MathUtils.clamp(frameFit.distance * zoomRatio, frameFit.minDistance, frameFit.maxDistance));
          camera.far = frameFit.maxDistance + 4;
          camera.updateProjectionMatrix(); controls.update(); render();
        };
        const observer = new ResizeObserver(resize); observer.observe(host); resize();
        const stop = () => { manual = true; cancelAnimationFrame(frame); frame = 0; };
        renderer.domElement.addEventListener('pointerdown', stop, { capture: true });
        renderer.domElement.addEventListener('wheel', stop, { capture: true, passive: true });
        controls.addEventListener('change', render);
        const keys = (event: KeyboardEvent) => {
          if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) return;
          event.preventDefault(); stop();
          if (event.key === 'ArrowLeft') group.rotation.y -= 0.15;
          if (event.key === 'ArrowRight') group.rotation.y += 0.15;
          if (event.key === 'ArrowUp') group.rotation.x -= 0.15;
          if (event.key === 'ArrowDown') group.rotation.x += 0.15;
          render();
        };
        host.addEventListener('keydown', keys);
        recolor.current = (next, nextInk) => { body.color.set(next); paint.color.set(nextInk === 'gold' ? '#dfb572' : '#c4c8ce'); render(); };
        const draw = (time: number) => {
          frame = 0;
          if (disposed || manual || motion.matches || document.hidden) return;
          frame = requestAnimationFrame(draw);
          if (time - last < 33) return;
          group.rotation.y += 0.003;
          render(); last = time;
        };
        const schedule = () => {
          if (motion.matches || document.hidden) { cancelAnimationFrame(frame); frame = 0; }
          if (!frame && !manual && !motion.matches && !document.hidden) frame = requestAnimationFrame(draw);
          else render();
        };
        motion.addEventListener('change', schedule); document.addEventListener('visibilitychange', schedule); schedule();
        cleanup = () => {
          observer.disconnect(); cancelAnimationFrame(frame); controls.dispose();
          controls.removeEventListener('change', render); motion.removeEventListener('change', schedule); document.removeEventListener('visibilitychange', schedule);
          renderer.domElement.removeEventListener('pointerdown', stop, { capture: true });
          renderer.domElement.removeEventListener('wheel', stop, { capture: true }); host.removeEventListener('keydown', keys);
          group.traverse(node => { if (node instanceof THREE.Mesh) node.geometry.dispose(); });
          body.dispose(); paint.dispose(); renderer.dispose(); renderer.domElement.remove(); recolor.current = undefined;
        };
        const url = `${process.env.NEXT_PUBLIC_BASE_PATH || ''}/models/set-prototype/${model}.glb`;
        const asset = await new GLTFLoader().loadAsync(url);
        if (disposed) { asset.scene.traverse(node => { if (node instanceof THREE.Mesh) node.geometry.dispose(); }); return; }
        asset.scene.traverse(node => {
          if (!(node instanceof THREE.Mesh)) return;
          const previous = node.material;
          node.material = previous.name.startsWith('Engraving') ? paint : body;
          previous.dispose();
        });
        group.add(frameSetModel(asset.scene)); render(); setState('ready');
      } catch (error) {
        if (!disposed) { cleanup?.(); cleanup = undefined; setState('fallback'); }
        console.warn('Не удалось загрузить модель', error);
      }
    })();
    return () => { disposed = true; cleanup?.(); };
  }, [model]);

  return <div ref={hostRef} className={styles.viewer} tabIndex={0} data-model={model} data-state={state} aria-busy={state === 'loading'} aria-label={`${label}: вращайте мышью или стрелками, масштабируйте колёсиком`}>
    {state !== 'ready' && <img src={fallback} alt="" className={styles.viewerFallback} />}
  </div>;
}
