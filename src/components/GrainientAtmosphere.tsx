'use client';

import { useEffect, useRef } from 'react';
import { GRAINIENT_FPS, atmosphereTime, grainientColor, grainientPalette, grainientSize, type RGB } from '@/lib/grainient';
import { grainientFragment } from '@/lib/grainientFragment';

const vertexSource = `#version 300 es
void main() {
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;

export default function GrainientAtmosphere() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const host = canvas?.parentElement;
    if (!canvas || !host) return;
    const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'low-power' });
    if (!gl) return;

    const compile = (type: number, source: string) => {
      const shader = gl.createShader(type);
      if (!shader) return null;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (gl.getShaderParameter(shader, gl.COMPILE_STATUS)) return shader;
      gl.deleteShader(shader);
      return null;
    };
    const vert = compile(gl.VERTEX_SHADER, vertexSource);
    const frag = compile(gl.FRAGMENT_SHADER, grainientFragment);
    const program = gl.createProgram();
    if (!vert || !frag || !program) {
      if (vert) gl.deleteShader(vert);
      if (frag) gl.deleteShader(frag);
      if (program) gl.deleteProgram(program);
      return;
    }
    gl.attachShader(program, vert);
    gl.attachShader(program, frag);
    gl.linkProgram(program);
    gl.deleteShader(vert);
    gl.deleteShader(frag);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) { gl.deleteProgram(program); return; }
    gl.useProgram(program);
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    const names = ['iResolution', 'iTime', 'uColor1', 'uColor2', 'uColor3', 'uBlendAngle', 'uCenterOffset'];
    const settings = {
      uTimeSpeed: .48, uColorBalance: -.06, uWarpStrength: 1.3, uWarpFrequency: 7,
      uWarpSpeed: 1.6, uWarpAmplitude: 7.5, uBlendSoftness: .18, uRotationAmount: 150,
      uNoiseScale: 2, uGrainAmount: .004, uGrainScale: 1, uGrainAnimated: 0,
      uContrast: 1, uGamma: 1, uSaturation: 1, uZoom: 1,
    };
    const uniforms = Object.fromEntries([...names, ...Object.keys(settings)].map(name => [name, gl.getUniformLocation(program, name)]));
    for (const [name, value] of Object.entries(settings)) gl.uniform1f(uniforms[name], value);

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    const desktop = window.matchMedia('(min-width: 58rem) and (min-height: 34rem)');
    const interval = 1000 / GRAINIENT_FPS;
    let visible = false, disposed = false, lost = false, raf = 0, last = 0;
    let palette: [RGB, RGB, RGB] | undefined;
    let target: [RGB, RGB, RGB] | undefined;
    const readTheme = () => {
      const css = getComputedStyle(host);
      const pigment = grainientColor(css.getPropertyValue('--atmosphere-pigment'));
      const shade = grainientColor(css.getPropertyValue('--grainient-shade'));
      if (pigment && shade) {
        target = grainientPalette(pigment, shade);
        if (!palette || reduced.matches) palette = target;
      }
    };
    const draw = (delta = 0) => {
      if (disposed || lost || !palette || !target) return;
      const weight = reduced.matches ? 1 : Math.min(1, delta / 420);
      palette = palette.map((rgb, i) => rgb.map((value, j) => value + (target![i][j] - value) * weight) as unknown as RGB) as [RGB, RGB, RGB];
      gl.uniform2f(uniforms.iResolution, canvas.width, canvas.height);
      gl.uniform1f(uniforms.iTime, atmosphereTime(host));
      gl.uniform1f(uniforms.uBlendAngle, desktop.matches ? 180 : -90);
      gl.uniform2f(uniforms.uCenterOffset, 0, desktop.matches ? 0 : .12);
      palette.forEach((rgb, i) => gl.uniform3f(uniforms['uColor' + (i + 1)], ...rgb));
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      canvas.dataset.state = 'ready';
    };
    const stop = () => { cancelAnimationFrame(raf); raf = 0; last = 0; };
    const tick = (now: number) => {
      raf = 0;
      if (disposed || lost || !visible || document.hidden || reduced.matches) { last = 0; return; }
      if (!last || now - last >= interval - 1) {
        const delta = last ? Math.min(now - last, 100) : interval;
        last = now;
        // The dice scene owns the signed animation clock.
        draw(delta);
      }
      raf = requestAnimationFrame(tick);
    };
    const schedule = () => {
      if (disposed || lost || !visible || document.hidden || reduced.matches) stop();
      else if (!raf) raf = requestAnimationFrame(tick);
    };
    const resize = () => {
      const size = grainientSize(host.clientWidth, host.clientHeight, window.devicePixelRatio || 1);
      canvas.width = size.width; canvas.height = size.height;
      gl.viewport(0, 0, canvas.width, canvas.height);
      readTheme();
      draw();
    };
    const onTheme = () => { readTheme(); if (reduced.matches || !visible) draw(420); schedule(); };
    const observer = new MutationObserver(onTheme);
    for (let node: HTMLElement | null = host; node; node = node.parentElement) {
      observer.observe(node, { attributes: true, attributeFilter: ['data-set-color', 'data-body', 'data-color', 'data-theme', 'class'] });
    }
    const size = new ResizeObserver(resize); size.observe(host);
    const intersection = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; schedule(); });
    intersection.observe(host);
    const onMotion = () => { readTheme(); draw(420); schedule(); };
    const onLost = (event: Event) => { event.preventDefault(); lost = true; stop(); canvas.dataset.state = 'fallback'; };
    reduced.addEventListener('change', onMotion);
    desktop.addEventListener('change', resize);
    document.addEventListener('visibilitychange', schedule);
    canvas.addEventListener('webglcontextlost', onLost);
    resize();
    return () => {
      disposed = true; stop();
      observer.disconnect(); size.disconnect(); intersection.disconnect();
      reduced.removeEventListener('change', onMotion);
      desktop.removeEventListener('change', resize);
      document.removeEventListener('visibilitychange', schedule);
      canvas.removeEventListener('webglcontextlost', onLost);
      gl.deleteVertexArray(vao); gl.deleteProgram(program);
      delete canvas.dataset.state;
    };
  }, []);

  return <>
    <canvas ref={ref} className="grainient-atmosphere" aria-hidden="true" />
    <span className="grainient-grain" aria-hidden="true" />
  </>;
}