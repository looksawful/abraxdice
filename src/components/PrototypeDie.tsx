'use client';

import { useEffect, useRef, useState } from 'react';
import type { DiceConfig } from '@/lib/catalog';
import styles from './SetConfiguratorPrototype.module.css';

const colors: Record<DiceConfig['shell'], string> = {
  '#000000': '#44434e', '#196641': '#186b45', '#A62D35': '#a62d35', '#215BA8': '#245da9',
};

export default function PrototypeDie({ model, color, fallback }: { model: string; color: DiceConfig['shell']; fallback: string }) {
  const hostRef = useRef<HTMLDivElement>(null);
  const colorRef = useRef(color);
  const recolor = useRef<((next: DiceConfig['shell']) => void) | undefined>(undefined);
  const [ready, setReady] = useState(false);
  colorRef.current = color;
  useEffect(() => { recolor.current?.(color); }, [color]);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    let disposed = false;
    let cleanup: (() => void) | undefined;
    setReady(false);
    void (async () => {
      try {
        const [THREE, { GLTFLoader }, { OrbitControls }] = await Promise.all([
          import('three'), import('three/addons/loaders/GLTFLoader.js'), import('three/addons/controls/OrbitControls.js'),
        ]);
        if (disposed) return;
        const scene = new THREE.Scene();
        const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 100);
        camera.position.set(0, 0, 5.6);
        const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'low-power' });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
        renderer.setClearColor(0x000000, 0);
        renderer.outputColorSpace = THREE.SRGBColorSpace;
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 1.2;
        renderer.domElement.setAttribute('aria-hidden', 'true');
        host.append(renderer.domElement);
        const controls = new OrbitControls(camera, renderer.domElement);
        controls.enablePan = false; controls.enableDamping = false; controls.minDistance = 4.6; controls.maxDistance = 9;
        controls.enabled = false;
        renderer.domElement.style.touchAction = 'pan-y';
        const group = new THREE.Group(); group.rotation.set(-0.28, 0.5, 0.05); scene.add(group);
        scene.add(new THREE.HemisphereLight(0xffffff, 0x77727c, 2));
        const key = new THREE.DirectionalLight(0xffffff, 2.4); key.position.set(3, 5, 7); scene.add(key);
        const rim = new THREE.DirectionalLight(0xd8e5ff, 2.4); rim.position.set(-5, 2, -2); scene.add(rim);
        const body = new THREE.MeshPhysicalMaterial({ color: colors[colorRef.current], metalness: 0.15, roughness: 0.28, clearcoat: 0.65, clearcoatRoughness: 0.16 });
        const ink = new THREE.MeshStandardMaterial({ color: '#dfb572', metalness: 0.58, roughness: 0.33 });
        let frame = 0, last = 0, manual = false;
        const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
        const resize = () => { const width = host.clientWidth || 1, height = host.clientHeight || 1; renderer.setSize(width, height, false); camera.aspect = width / height; camera.updateProjectionMatrix(); renderer.render(scene, camera); };
        const observer = new ResizeObserver(resize); observer.observe(host); resize();
        const stop = () => { manual = true; controls.enabled = true; renderer.domElement.style.touchAction = 'none'; };
        renderer.domElement.addEventListener('pointerdown', stop, { once: true });
        const keys = (event: KeyboardEvent) => {
          if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) return;
          event.preventDefault(); stop();
          if (event.key === 'ArrowLeft') group.rotation.y -= 0.15;
          if (event.key === 'ArrowRight') group.rotation.y += 0.15;
          if (event.key === 'ArrowUp') group.rotation.x -= 0.15;
          if (event.key === 'ArrowDown') group.rotation.x += 0.15;
        };
        host.addEventListener('keydown', keys);
        recolor.current = next => { body.color.set(colors[next]); renderer.render(scene, camera); };
        const draw = (time: number) => {
          if (disposed) return;
          frame = requestAnimationFrame(draw);
          if (document.hidden || time - last < 33) return;
          if (!manual && !motion.matches) group.rotation.y += 0.003;
          renderer.render(scene, camera); last = time;
        };
        frame = requestAnimationFrame(draw);
        cleanup = () => {
          observer.disconnect(); cancelAnimationFrame(frame); controls.dispose();
          renderer.domElement.removeEventListener('pointerdown', stop); host.removeEventListener('keydown', keys);
          group.traverse(node => { if (node instanceof THREE.Mesh) node.geometry.dispose(); });
          body.dispose(); ink.dispose(); renderer.dispose(); renderer.domElement.remove(); recolor.current = undefined;
        };
        const url = `${process.env.NEXT_PUBLIC_BASE_PATH || ''}/models/set-prototype/${model}.glb`;
        const asset = await new GLTFLoader().loadAsync(url);
        if (disposed) { asset.scene.traverse(node => { if (node instanceof THREE.Mesh) node.geometry.dispose(); }); return; }
        asset.scene.traverse(node => {
          if (!(node instanceof THREE.Mesh)) return;
          const previous = node.material;
          node.material = previous.name.startsWith('Engraving') ? ink : body;
          previous.dispose();
        });
        group.add(asset.scene); setReady(true);
      } catch (error) { console.warn('Не удалось загрузить модель для прототипа', error); }
    })();
    return () => { disposed = true; cleanup?.(); };
  }, [model]);

  return <div ref={hostRef} className={styles.viewer} tabIndex={0} aria-label="3D-превью: вращайте мышью или стрелками, масштабируйте колёсиком">
    {!ready && <img src={fallback} alt="" className={styles.viewerFallback} />}
  </div>;
}
