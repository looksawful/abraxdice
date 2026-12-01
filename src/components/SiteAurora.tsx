'use client';

import { useEffect, useRef } from 'react';

const vertexShader = `
  attribute vec2 position;
  varying vec2 uv;

  void main() {
    uv = position * 0.5 + 0.5;
    gl_Position = vec4(position, 0.0, 1.0);
  }
`;

// Polar halo adapted from AwfulShading's wave.js (MIT, Ivan Krushinsky).
const fragmentShader = `
  #ifdef GL_FRAGMENT_PRECISION_HIGH
    precision highp float;
  #else
    precision mediump float;
  #endif
  varying vec2 uv;
  uniform float time;
  uniform float aspect;
  uniform float activity;
  uniform vec3 primary;
  uniform vec3 secondary;
  uniform float strength;

  float glow(float distance, float width) {
    float scaled = distance / width;
    return exp(-scaled * scaled);
  }

  void main() {
    vec2 p = (uv - vec2(0.5, 0.59)) * vec2(aspect, 1.0);
    p /= clamp(aspect / 0.82, 0.53, 1.0);
    float radius = length(p * vec2(0.87, 1.0));
    float spin = atan(p.y, p.x + 0.00001) - time * 0.78;
    float breath = 0.5 + 0.5 * sin(time * 2.35);
    float bend = 0.83 + 0.23 * sin(time * 1.7) + 0.52 * activity;

    float rim = 0.29 + 0.028 * breath + 0.043 * activity;
    rim += bend * (0.061 * sin(3.0 * spin + time * 0.53)
      + 0.036 * cos(5.0 * spin - time * 0.91));
    rim += 0.015 * sin(8.0 * spin + radius * 9.0 - time * 1.3);
    float edge = radius - rim;

    float fold = 0.5 + 0.5 * cos(5.0 * spin - radius * 24.0 + time * 0.74);
    float plume = 0.10 + 0.11 * fold * fold + 0.044 * activity;
    float haze = glow(edge, plume);
    float ribbon = glow(edge + 0.035, 0.065 + 0.022 * breath);
    float filament = glow(edge + 0.019 * sin(7.0 * spin + radius * 13.0), 0.021);
    float falloff = smoothstep(0.09, 0.19, radius) * (1.0 - smoothstep(0.40, 0.82, radius));
    float light = falloff * (0.51 * haze + (0.24 + 0.10 * breath + 0.19 * activity) * ribbon
      + 0.14 * fold * filament);

    float hue = 0.5 + 0.5 * sin(spin + radius * 7.0 + 0.6 * sin(3.0 * spin + time * 0.62));
    vec3 color = mix(primary, secondary, smoothstep(0.12, 0.88, hue));
    // Break up bands in the broad, low-contrast areas of the glow.
    float dither = fract(52.9829 * fract(dot(gl_FragCoord.xy, vec2(0.06711, 0.00584)))) - 0.5;
    gl_FragColor = vec4(color, clamp(light * strength + dither / 255.0, 0.0, 1.0));
  }
`;

function compile(gl: WebGLRenderingContext, type: number, source: string) {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (gl.getShaderParameter(shader, gl.COMPILE_STATUS)) return shader;
  gl.deleteShader(shader);
  return null;
}

function createRenderer(canvas: HTMLCanvasElement) {
  const gl = canvas.getContext('webgl', {
    alpha: true, antialias: false, depth: false, premultipliedAlpha: false, powerPreference: 'low-power',
  });
  if (!gl || gl.isContextLost()) return null;

  const vertex = compile(gl, gl.VERTEX_SHADER, vertexShader);
  const fragment = compile(gl, gl.FRAGMENT_SHADER, fragmentShader);
  const program = gl.createProgram();
  if (vertex && fragment && program) {
    gl.attachShader(program, vertex);
    gl.attachShader(program, fragment);
    gl.linkProgram(program);
  }
  gl.deleteShader(vertex);
  gl.deleteShader(fragment);
  const buffer = gl.createBuffer();
  const dispose = () => {
    gl.deleteBuffer(buffer);
    gl.deleteProgram(program);
  };
  if (!program || !buffer || !gl.getProgramParameter(program, gl.LINK_STATUS)) {
    dispose();
    return null;
  }

  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const position = gl.getAttribLocation(program, 'position');
  gl.enableVertexAttribArray(position);
  gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);
  const timeUniform = gl.getUniformLocation(program, 'time');
  const aspectUniform = gl.getUniformLocation(program, 'aspect');
  const activityUniform = gl.getUniformLocation(program, 'activity');
  const primaryUniform = gl.getUniformLocation(program, 'primary');
  const secondaryUniform = gl.getUniformLocation(program, 'secondary');
  const strengthUniform = gl.getUniformLocation(program, 'strength');

  return {
    dispose,
    resize() {
      const { clientWidth: width, clientHeight: height } = canvas;
      const scale = Math.min(0.85, 1000 / Math.max(width, 1), 800 / Math.max(height, 1));
      canvas.width = Math.max(1, Math.round(width * scale));
      canvas.height = Math.max(1, Math.round(height * scale));
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform1f(aspectUniform, canvas.width / canvas.height);
    },
    draw(time: number, palette: number[], activity: number) {
      gl.uniform1f(timeUniform, time);
      gl.uniform1f(activityUniform, activity);
      gl.uniform3f(primaryUniform, palette[0], palette[1], palette[2]);
      gl.uniform3f(secondaryUniform, palette[3], palette[4], palette[5]);
      gl.uniform1f(strengthUniform, palette[6]);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
  };
}

function readPalette(root: HTMLElement) {
  const styles = getComputedStyle(root);
  const rgb = (name: string) => {
    const hex = Number.parseInt(styles.getPropertyValue(name).trim().slice(1), 16);
    return [16, 8, 0].map(shift => ((hex >> shift) & 255) / 255);
  };
  return [...rgb('--aurora-primary'), ...rgb('--aurora-secondary'), Number(styles.getPropertyValue('--aurora-strength'))];
}

export default function SiteAurora() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const root = document.documentElement;
    const staticMode = matchMedia('(prefers-reduced-motion: reduce), (forced-colors: active)');
    let renderer: ReturnType<typeof createRenderer> = null;
    let frame = 0;
    let previousFrame = 0;
    let time = 0;
    let impulse = 0;
    let activity = 0;
    let target = readPalette(root);
    let palette = [...target];

    const pulse = (amount: number) => {
      if (renderer && !document.hidden) impulse = Math.max(impulse, amount);
    };
    const reactToDie = (event: Event) => pulse((event as CustomEvent<number>).detail);

    function stop() {
      cancelAnimationFrame(frame);
      frame = 0;
      previousFrame = 0;
    }

    function draw(now: number) {
      frame = 0;
      if (!renderer || document.hidden) return;
      const elapsed = previousFrame === 0 ? 34 : now - previousFrame;
      if (elapsed >= 1000 / 32) {
        previousFrame = now;
        const dt = Math.min(elapsed, 50) / 1000;
        activity += (impulse - activity) * (1 - Math.exp(-dt * 12));
        impulse *= Math.exp(-dt * 2.4);
        time += dt * (1 + 0.65 * activity);
        const blend = 1 - Math.exp(-dt * 9);
        for (let index = 0; index < palette.length; index++) {
          palette[index] += (target[index] - palette[index]) * blend;
        }
        renderer.draw(time, palette, activity);
      }
      frame = requestAnimationFrame(draw);
    }

    const updateVisibility = () => {
      if (document.hidden) stop();
      else if (renderer && !frame) frame = requestAnimationFrame(draw);
    };
    const release = () => {
      stop();
      impulse = 0;
      activity = 0;
      canvas.removeAttribute('data-ready');
      renderer?.dispose();
      renderer = null;
    };
    const updateMode = () => {
      if (staticMode.matches) {
        release();
        return;
      }
      if (renderer) return;
      try { renderer = createRenderer(canvas); } catch { return; }
      if (!renderer) return;
      target = readPalette(root);
      palette = [...target];
      renderer.resize();
      renderer.draw(time, palette, activity);
      canvas.setAttribute('data-ready', '');
      updateVisibility();
    };
    const onContextLost = (event: Event) => {
      event.preventDefault();
      release();
    };
    const resize = new ResizeObserver(() => {
      renderer?.resize();
      renderer?.draw(time, palette, activity);
    });
    const theme = new MutationObserver(() => {
      const next = readPalette(root);
      if (next.slice(0, 6).some((channel, index) => channel !== target[index])) pulse(1);
      target = next;
    });
    resize.observe(canvas);
    theme.observe(root, { attributes: true, attributeFilter: ['data-theme', 'data-set-color', 'data-set-ink'] });
    staticMode.addEventListener('change', updateMode);
    document.addEventListener('visibilitychange', updateVisibility);
    document.addEventListener('abraxdice:die-motion', reactToDie);
    canvas.addEventListener('webglcontextlost', onContextLost);
    canvas.addEventListener('webglcontextrestored', updateMode);
    updateMode();

    return () => {
      release();
      resize.disconnect();
      theme.disconnect();
      staticMode.removeEventListener('change', updateMode);
      document.removeEventListener('visibilitychange', updateVisibility);
      document.removeEventListener('abraxdice:die-motion', reactToDie);
      canvas.removeEventListener('webglcontextlost', onContextLost);
      canvas.removeEventListener('webglcontextrestored', updateMode);
    };
  }, []);

  return <div className="site-aurora" aria-hidden="true"><canvas ref={canvasRef} /></div>;
}
