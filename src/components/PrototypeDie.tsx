'use client';

import { viewerCopy } from '@/content/common';
import { useEffect, useRef, useState } from 'react';
import { setModelUrl, twoToneSecondary, type BodyColor, type Filler, type NumeralColor } from '@/lib/setPrototype';
import styles from './PrototypeDie.module.css';
import DiceLoader from './DiceLoader';
import { resinMarbleField } from '@/lib/diceTransitionShaders';

export default function PrototypeDie({ model, color, ink, fallback, label, bodyColor, clear = false, filler = 'none', passive = false, inline = false }: { model: string; color: string; ink: NumeralColor; fallback: string; label: string; bodyColor?: BodyColor; clear?: boolean; filler?: Filler; passive?: boolean; inline?: boolean }) {
  const hostRef = useRef<HTMLDivElement>(null);
  const colorRef = useRef(color);
  const inkRef = useRef(ink);
  const clearRef = useRef(clear); clearRef.current = clear;
  const recolor = useRef<((next: string, paint: NumeralColor, clear: boolean) => void) | undefined>(undefined);
  const [state, setState] = useState<'loading' | 'ready' | 'fallback'>('loading');
  colorRef.current = color;
  inkRef.current = ink;
  useEffect(() => { recolor.current?.(color, ink, clear); }, [color, ink, clear]);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    let disposed = false;
    let cleanup: (() => void) | undefined;
    setState('loading');
    const showFallback = () => {
      if (disposed) return;
      disposed = true;
      window.clearTimeout(slowLoad);
      cleanup?.(); cleanup = undefined;
      setState('fallback');
    };
    const slowLoad = window.setTimeout(showFallback, 15000);
    void (async () => {
      try {
        const [THREE, { GLTFLoader }, { OrbitControls }, { frameSetModel, fitSetCamera, numeralPaint }, { HDRLoader }, { createStudioEnvironment, TWIN_STRIPS }] = await Promise.all([
          import('three'), import('three/addons/loaders/GLTFLoader.js'), import('three/addons/controls/OrbitControls.js'), import('@/lib/setPreview'), import('three/addons/loaders/HDRLoader.js'), import('@/lib/studioEnvironment'),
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
        controls.enabled = !passive; controls.enablePan = false; controls.enableDamping = false;
        controls.enableZoom = !inline;
        // Horizontal swipes belong to the reel; vertical drags still turn the die.
        renderer.domElement.style.touchAction = passive ? 'auto' : inline ? 'pan-x pinch-zoom' : 'none';
        const group = new THREE.Group(); group.rotation.set(-0.28, 0.5, 0.05); scene.add(group);
        const ambient = new THREE.HemisphereLight(0xffffff, 0x77727c, 2); scene.add(ambient);
        const key = new THREE.DirectionalLight(0xffffff, 2.4); key.position.set(3, 5, 7); scene.add(key);
        const rim = new THREE.DirectionalLight(0xd8e5ff, 2.4); rim.position.set(-5, 2, -2); scene.add(rim);
        const body = new THREE.MeshPhysicalMaterial({ metalness: 0 });
        const secondColor = bodyColor && twoToneSecondary[bodyColor];
        const resin = { value: bodyColor === 'clear' || bodyColor === 'black' || Boolean(secondColor) || ['water-blue','water-turquoise','yellow','brown','warm-red'].includes(bodyColor ?? '') ? 1 : 0 };
        const secondary = { value: new THREE.Color(secondColor || '#ffffff') };
        const marble = { value: secondColor ? 1 : 0 };
        if (resin.value) body.onBeforeCompile = shader => {
          shader.uniforms.uPreviewSecondary = secondary;
          shader.uniforms.uPreviewMarble = marble;
          shader.vertexShader = 'varying vec3 vResinPoint;\n' + shader.vertexShader.replace(
            '#include <begin_vertex>', '#include <begin_vertex>\nvResinPoint = position;',
          );
          shader.fragmentShader = `varying vec3 vResinPoint; uniform vec3 uPreviewSecondary; uniform float uPreviewMarble;
            ${resinMarbleField}
` + shader.fragmentShader
            .replace('#include <color_fragment>', `#include <color_fragment>
              float resinVein = uPreviewMarble * resinMarble(vResinPoint);
              diffuseColor.rgb = mix(diffuseColor.rgb, uPreviewSecondary, resinVein);`)
            .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
              float resinGrain = fract(sin(dot(floor(vResinPoint * 180.0), vec3(13.71, 71.19, 43.13))) * 43758.5);
              roughnessFactor *= mix(.82, 1.18, resinGrain);`)
            .replace('#include <transmission_fragment>', THREE.ShaderChunk.transmission_fragment.replace(
              'material.attenuationColor = attenuationColor;',
              'material.attenuationColor = mix(attenuationColor, uPreviewSecondary, resinVein);',
            ));
        };
        const paint = new THREE.MeshStandardMaterial({ metalness: 0.35, roughness: 0.42 });
        // Symbolic inclusions, awaiting calibrated photographs/material samples.
        const inclusionColors: Record<Filler, string> = { none: '#ffffff', glow: '#d6f5a2', moss: '#436d35', glass: '#d9e5ed', foil: '#e2b65b', glitter: '#e5c4e8', 'black-streaks': '#17171a', 'white-streaks': '#faf7f0', stones: '#9a6c86', 'glitter-red': '#d7444d', 'glitter-green': '#519e53', 'glitter-rainbow': '#e5c4e8', 'glitter-clear': '#e2e8eb' };
        const inclusionMaterial = filler === 'none' ? null : new THREE.MeshStandardMaterial({ color: inclusionColors[filler], metalness: (['foil', 'glass'].includes(filler) || filler.startsWith('glitter')) ? .7 : .05, roughness: .4, emissive: filler === 'glow' ? '#799c35' : '#000000', emissiveIntensity: .5 });
        if (inclusionMaterial) {
          for (let i = 0; i < 28; i++) {
            const inclusion = new THREE.Mesh(new THREE.IcosahedronGeometry(filler.startsWith('glitter') ? .018 : .055, 0), inclusionMaterial);
            const angle = i * 2.39996, radius = .55 * Math.sqrt((i + .5) / 28);
            inclusion.position.set(Math.cos(angle) * radius, Math.sin(angle) * radius, Math.sin(i * 1.7) * .3);
            inclusion.rotation.set(i, i * .7, i * .3);
            if (['foil', 'glass'].includes(filler)) inclusion.scale.z = .12;
            if (filler.includes('streaks')) inclusion.scale.set(.35, 3.8, .35);
            group.add(inclusion);
          }
        }
        let frame = 0, last = 0, manual = false;
        const quarterTurn = Math.PI / 2;
        let lastQuarter = Math.floor(group.rotation.y / quarterTurn);
        const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
        const pulse = (amount: number) => {
          if (!inline && !motion.matches) host.dispatchEvent(new CustomEvent('abraxdice:die-motion', { bubbles: true, detail: amount }));
        };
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
        const stop = () => { if (passive) return; manual = true; cancelAnimationFrame(frame); frame = 0; };
        renderer.domElement.addEventListener('pointerdown', stop, { capture: true });
        if (!inline) renderer.domElement.addEventListener('wheel', stop, { capture: true, passive: true });
        let interacting = false;
        const startInteraction = () => { interacting = true; };
        const endInteraction = () => { interacting = false; };
        const orbit = () => {
          if (interacting) pulse(0.78);
          render();
        };
        controls.addEventListener('start', startInteraction);
        controls.addEventListener('end', endInteraction);
        controls.addEventListener('change', orbit);
        const keys = (event: KeyboardEvent) => {
          if (passive) return;
          if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) return;
          event.preventDefault(); stop();
          if (event.key === 'ArrowLeft') group.rotation.y -= 0.15;
          if (event.key === 'ArrowRight') group.rotation.y += 0.15;
          if (event.key === 'ArrowUp') group.rotation.x -= 0.15;
          if (event.key === 'ArrowDown') group.rotation.x += 0.15;
          pulse(0.78);
          render();
        };
        host.addEventListener('keydown', keys);
        recolor.current = (next, nextInk, isClear) => {
          body.color.set(next);
          body.transmission = resin.value ? (bodyColor === 'red-white' ? .66 : .9) : 0;
          body.thickness = resin.value ? .75 : 0;
          body.ior = 1.52;
          body.attenuationDistance = resin.value ? (bodyColor === 'black' || bodyColor === 'red-green-dark' ? .7 : 1.6) : Infinity;
          body.attenuationColor.set(bodyColor === 'black' ? '#807983' : bodyColor === 'clear' ? '#fafafa' : next);
          if (bodyColor === 'clear' || bodyColor === 'black') body.color.set('#fff8f4');
          body.transparent = !resin.value && !isClear && filler !== 'none';
          body.opacity = body.transparent ? 0.72 : 1;
          body.roughness = resin.value ? .16 : isClear ? .3 : .42;
          body.depthWrite = !body.transparent;
          body.needsUpdate = true;
          paint.color.set(numeralPaint[nextInk][isClear ? 'clear' : 'standard']);
          render();
        };
        recolor.current(colorRef.current, inkRef.current, clearRef.current);
        const draw = (time: number) => {
          frame = 0;
          if (disposed || inline || manual || motion.matches || document.hidden) return;
          frame = requestAnimationFrame(draw);
          if (time - last < 33) return;
          group.rotation.y += 0.003;
          const quarter = Math.floor(group.rotation.y / quarterTurn);
          if (quarter !== lastQuarter) {
            lastQuarter = quarter;
            pulse(0.48);
          }
          render(); last = time;
        };
        const schedule = () => {
          if (motion.matches || document.hidden) { cancelAnimationFrame(frame); frame = 0; }
          if (!inline && !frame && !manual && !motion.matches && !document.hidden) frame = requestAnimationFrame(draw);
          else render();
        };
        motion.addEventListener('change', schedule); document.addEventListener('visibilitychange', schedule); schedule();
        const onLost = (event: Event) => { event.preventDefault(); showFallback(); };
        renderer.domElement.addEventListener('webglcontextlost', onLost);
        cleanup = () => {
          renderer.domElement.removeEventListener('webglcontextlost', onLost);
          observer.disconnect(); cancelAnimationFrame(frame); controls.dispose();
          controls.removeEventListener('start', startInteraction);
          controls.removeEventListener('end', endInteraction);
          controls.removeEventListener('change', orbit); motion.removeEventListener('change', schedule); document.removeEventListener('visibilitychange', schedule);
          renderer.domElement.removeEventListener('pointerdown', stop, { capture: true });
          renderer.domElement.removeEventListener('wheel', stop, { capture: true }); host.removeEventListener('keydown', keys);
          group.traverse(node => { if (node instanceof THREE.Mesh) node.geometry.dispose(); });
          scene.environment?.dispose(); body.dispose(); paint.dispose(); inclusionMaterial?.dispose(); renderer.dispose(); if (inline) renderer.forceContextLoss(); renderer.domElement.remove(); recolor.current = undefined;
        };
        const url = setModelUrl(model, process.env.NEXT_PUBLIC_BASE_PATH || '');
        const base = process.env.NEXT_PUBLIC_BASE_PATH || '';
        // Use the same reflection rig as hero and constructor; the direct
        // lights above remain a fallback if the HDR asset cannot be loaded.
        const hdr = await new HDRLoader().loadAsync(base + '/environments/catalog-rim.hdr').catch(() => null);
        if (disposed) { hdr?.dispose(); return; }
        if (hdr) {
          try {
            scene.environment = createStudioEnvironment(hdr, 512);
            scene.environmentIntensity = TWIN_STRIPS.environmentIntensity;
            ambient.intensity = TWIN_STRIPS.fill;
            scene.remove(key, rim);
            renderer.toneMappingExposure = .76;
          } finally { hdr.dispose(); }
        }
        const asset = await new GLTFLoader().loadAsync(url);
        if (disposed) { asset.scene.traverse(node => { if (node instanceof THREE.Mesh) node.geometry.dispose(); }); return; }
        asset.scene.traverse(node => {
          if (!(node instanceof THREE.Mesh)) return;
          const previous = node.material;
          node.material = previous.name.startsWith('Engraving') ? paint : body;
          previous.dispose();
        });
        group.add(frameSetModel(asset.scene)); render(); window.clearTimeout(slowLoad); setState('ready');
      } catch (error) {
        if (disposed) return;
        showFallback();
        console.warn('Не удалось загрузить модель', error);
      }
    })();
    return () => { disposed = true; window.clearTimeout(slowLoad); cleanup?.(); };
  }, [model, filler, passive, inline, bodyColor]);

  return <div ref={hostRef} className={styles.viewer} tabIndex={passive ? undefined : 0} data-dice-viewer="" data-passive={passive} data-inline={inline} data-clear={clear} data-model={model} data-state={state} aria-busy={state === 'loading'} aria-label={passive ? label : label + (inline ? viewerCopy.inlineControls : viewerCopy.prototypeControls)}>
    <DiceLoader active={state === 'loading'} />
    {(state === 'fallback' || (inline && state === 'loading')) && <img src={fallback} alt="" className={styles.viewerFallback} />}
  </div>;
}
