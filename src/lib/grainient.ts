export type RGB = readonly [number, number, number];
export const GRAINIENT_PIXEL_BUDGET = 360_000;
export const GRAINIENT_FPS = 15;

export function grainientSize(width: number, height: number, dpr = 1) {
  const w = Math.max(1, width), h = Math.max(1, height);
  const scale = Math.min(1, dpr, Math.sqrt(GRAINIENT_PIXEL_BUDGET / (w * h)));
  const x = Math.min(GRAINIENT_PIXEL_BUDGET, Math.max(1, Math.floor(w * scale)));
  const y = Math.max(1, Math.min(Math.floor(GRAINIENT_PIXEL_BUDGET / x), Math.floor(h * scale)));
  return { width: x, height: y };
}

export function grainientPalette(pigment: RGB, shade: RGB): [RGB, RGB, RGB] {
  return [pigment, [0, 1, 2].map(i => shade[i] + (pigment[i] - shade[i]) * 0.48) as unknown as RGB, shade];
}

export function grainientColor(hex: string): RGB | undefined {
  const match = /^#([0-9a-f]{6})$/i.exec(hex.trim());
  if (!match) return;
  return [0, 2, 4].map(i => parseInt(match[1].slice(i, i + 2), 16) / 255) as unknown as RGB;
}