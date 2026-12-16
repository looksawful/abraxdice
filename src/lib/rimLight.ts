import { DataTexture, DataUtils, EquirectangularReflectionMapping, HalfFloatType, LinearFilter, RGBAFormat } from 'three';
import { bodyColors, type CastShell } from './setPrototype.ts';
import { TWIN_STRIPS } from './studioEnvironment.ts';

// Linear RGB filters for the rear strip. The large front key remains neutral.
export const rimFilters = Object.fromEntries(bodyColors.map(color=>[color.shell,color.rim])) as unknown as Record<CastShell,readonly [number,number,number]>;

const rimWeights = new WeakMap<DataTexture, Float32Array>();

export function colorRimLight(source: DataTexture, shell: CastShell, studio=true) {
  const { data, width, height } = source.image;
  const pixels = new Uint16Array(data as Uint16Array);
  const filter = rimFilters[shell];
  // The colored rear light tracks the shared studio preset.
  const rear = TWIN_STRIPS.strips[1];
  const azimuth = studio ? Math.PI / 2 - (rear.u - .5) * 2 * Math.PI : 139 * Math.PI / 180;
  const elevation = studio ? (.5 - rear.v) * Math.PI : 23 * Math.PI / 180;
  let weights = rimWeights.get(source);
  if (!weights) {
  weights = new Float32Array(width*height);
  for (let y = 0; y < height; y++) {
    const latitude = (0.5 - (y + 0.5) / height) * Math.PI;
    for (let x = 0; x < width; x++) {
      const longitude = ((x + 0.5) / width - 0.5) * 2 * Math.PI;
      const horizontal = Math.PI / 2 - longitude - azimuth;
      const across = Math.cos(latitude) * Math.sin(horizontal);
      const depth = Math.cos(latitude) * Math.cos(horizontal);
      const vertical = Math.sin(latitude) * Math.cos(elevation) - depth * Math.sin(elevation);
      const forward = Math.sin(latitude) * Math.sin(elevation) + depth * Math.cos(elevation);
      if (forward <= 0) continue;
      const u = Math.atan2(across, forward) / 0.28;
      const v = Math.atan2(vertical, forward) / 0.61;
      const weight = Math.exp(-0.5 * (u * u + v * v));
      weights[y*width+x] = weight;
    }
  }
  rimWeights.set(source,weights);
  }
  for(let i=0;i<weights.length;i++){
    const weight=weights[i];if(weight<.001)continue;
    for(let c=0;c<3;c++){
      const index=i*4+c,radiance=DataUtils.fromHalfFloat(pixels[index]);
      pixels[index]=DataUtils.toHalfFloat(radiance*(1-weight*(1-filter[c])));
    }
  }

  const texture = new DataTexture(pixels, width, height, RGBAFormat, HalfFloatType);
  texture.colorSpace = source.colorSpace;
  texture.flipY = source.flipY;
  texture.mapping = EquirectangularReflectionMapping;
  texture.minFilter = texture.magFilter = LinearFilter;
  texture.needsUpdate = true;
  return texture;
}
