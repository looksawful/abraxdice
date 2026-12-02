// Cast optics adapted from AwfulShading (MIT, Ivan Krushinsky).
// See public/models/cast/awfulshading-code-license.txt.
import {
  Color, Matrix4, Mesh, MeshPhysicalMaterial, MeshStandardMaterial, PlaneGeometry,
  ShaderChunk, SRGBColorSpace, TextureLoader, Vector3, type Texture,
} from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { ConvexHull } from 'three/addons/math/ConvexHull.js';
import type { DiceConfig } from './catalog';
import { rimFilters } from './rimLight';

import { numeralDissolve, numeralHighlight, numeralUniforms, pigmentRefraction, pigmentUniforms } from './diceTransitionShaders';

const castTints: Record<DiceConfig['shell'], string> = {
  '#000000': '#55515e', '#196641': '#58d096', '#A62D35': '#dc5965', '#215BA8': '#6aa7ed',
};

const redTint = new Color(castTints['#A62D35']);
const maxPlanes = 24;

// One cell per value, in row-major order. Ten and twenty are shared with D%.
const labels = [
  ...Array.from({ length: 21 }, (_, index) => String(index)),
  '00', '30', '40', '50', '60', '70', '80', '90',
];
type Point = [number, number, number];
type Marking = { normal: Point; center: Point; up: Point; size: number; label: string };

export async function loadNumerals(font: DiceConfig['font'], basePath: string) {
  const map = await new TextureLoader().loadAsync(`${basePath}/numerals/${font}.webp`);
  map.colorSpace = SRGBColorSpace;
  return map;
}

function setDye(dye: Vector3, tint: Color) {
  dye.set(
    0.72 * Math.log(tint.r) / Math.log(redTint.r),
    1.65 * Math.log(tint.g) / Math.log(redTint.g),
    1.26 * Math.log(tint.b) / Math.log(redTint.b),
  );
}

/** Use the authored D4 meshes (body + engraved numerals), not proxy geometry. */
export type CastShapeModel = 'd4-1' | 'd4-3';

function authoredCastPlanes(body: Mesh): number[][] {
  const positions=body.geometry.getAttribute('position');
  const points=Array.from({length:positions.count},(_,i)=>new Vector3().fromBufferAttribute(positions,i));
  const hull=new ConvexHull().setFromPoints(points);
  const planes: number[][]=[];
  for(const face of hull.faces){
    const n=face.normal;
    if(planes.some(p=>p[0]*n.x+p[1]*n.y+p[2]*n.z>.99999 && Math.abs(p[3]-face.constant)<1e-4))continue;
    planes.push([n.x,n.y,n.z,face.constant]);
  }
  if(!planes.length||planes.length>maxPlanes||planes.some(p=>p[3]<=0))throw Error('Unsupported authored convex envelope');
  return planes;
}

export async function loadCastDie(config: DiceConfig, basePath: string, onAssetReady?: () => void, animated = false, shapeModel?: CastShapeModel) {
  const report = <T,>(asset: Promise<T>) => asset.then(result => {
    onAssetReady?.();
    return result;
  });
  if(shapeModel&&config.shape!=='d4')throw Error('Authored variant requires D4');
  const filename = config.shape === 'd%' ? 'd00' : config.shape;
  const modelUrl=shapeModel ? `${basePath}/models/set-prototype/${shapeModel}.glb`
    : `${basePath}/models/cast/${filename}.glb?v=2`;
  const [{ scene }, map] = await Promise.all([
    report(new GLTFLoader().loadAsync(modelUrl)),
    report(loadNumerals(config.font, basePath)),
  ]);
  const engravingMeshes=new Set<Mesh>();
  let planes: number[][], markings: Marking[];
  if(shapeModel){
    const bodies: Mesh[]=[];
    scene.traverse(node=>{
      if(!(node instanceof Mesh))return;
      const name=node.material.name;
      if(name.startsWith('Engraving'))engravingMeshes.add(node);
      else if(name.startsWith('Body'))bodies.push(node);
    });
    if(bodies.length!==1||!engravingMeshes.size)throw Error('Authored D4 requires body and engraving meshes');
    planes=authoredCastPlanes(bodies[0]);
    markings=[];
  }else{
    ({castPlanes:planes,markings}=scene.children[0].userData as {castPlanes:number[][];markings:Marking[]});
  }
  const castPlanes = new Float32Array(maxPlanes * 4);
  planes.slice(0, maxPlanes).forEach((plane, index) => castPlanes.set(plane, index * 4));
  // Scale absorption and inclusions relative to the approved D20 inradius.
  const castScale = Math.min(...planes.map(plane => plane[3])) / 1.335319;
  const normals = markings.map(marking => new Vector3(...marking.normal));
  const surface = new MeshPhysicalMaterial({
    color: '#fff1ea', transmission: 1, thickness: 1, flatShading: true,
    roughness: 0.105, ior: 1.52, envMapIntensity: 0.58,
  });
  const rimFilter = new Vector3(1, 1, 1);
  const dyeDensity = new Vector3();
  const effects = { ink: { value: 1 }, glint: { value: 1.7 } };
  const paint = {
    uNextTint: { value: new Color() },
    uNextDye: { value: new Vector3() },
    uNextRim: { value: new Vector3() },
    uNextDistance: { value: 1 },
    uPaintFlow: { value: 0 },
    uFlowDirection: { value: 1 },
  };
  const distance = (shell: DiceConfig['shell']) => castScale * (shell === '#000000' ? 0.97 : 1.32);
  surface.customProgramCacheKey = () => animated ? 'cast-transition' : 'cast-still';
  surface.onBeforeCompile = shader => {
    shader.uniforms.uCastPlanes = { value: castPlanes };
    shader.uniforms.uRimFilter = { value: rimFilter };
    shader.uniforms.uDyeDensity = { value: dyeDensity };
    shader.uniforms.uCastScale = { value: castScale };
    if (animated) Object.assign(shader.uniforms, paint);
    shader.vertexShader = 'varying vec3 vCastPosition;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>', '#include <begin_vertex>\nvCastPosition = position;',
    );
    // The refracted ray exits the die's convex envelope. Its length controls bulk absorption.
    shader.fragmentShader = `
      varying vec3 vCastPosition;
      uniform vec4 uCastPlanes[${maxPlanes}];
      uniform vec3 uRimFilter;
      uniform vec3 uDyeDensity;
      uniform float uCastScale;
      ${animated ? pigmentUniforms : ''}

      float pathThroughCast(vec3 start, vec3 ray) {
        float distance = 4.0;
        for (int i = 0; i < ${maxPlanes}; i++) {
          vec4 plane = uCastPlanes[i];
          float slope = dot(plane.xyz, ray);
          if (slope > 0.0001) distance = min(distance, (plane.w - dot(plane.xyz, start)) / slope);
        }
        return clamp(distance, 0.014, 3.4);
      }

      float dyeConcentration(vec3 p) {
        float warp = sin(p.z * 3.8 + p.y * 2.4) + 0.37 * sin(p.z * 7.7 - p.x * 4.0);
        float vein = sin(p.x * 3.1 - p.y * 1.85 + warp);
        float wisps = sin(p.z * 9.5 + p.y * 6.0 + warp * 3.8);
        return smoothstep(-0.26, 0.70, vein + wisps * 0.17);
      }
      // Sample inclusions on the refracted ray, in D20-normalized model coordinates.
      vec2 internalBubble(vec3 start, vec3 ray, float path, vec3 light, vec3 center, float radius) {
        vec3 offset = center - start;
        float depth = dot(offset, ray);
        vec3 radial = ray * depth - offset;
        float distance = length(radial) / radius;
        float pixel = fwidth(distance);
        float blur = 0.12 + 0.13 * max(0.0, depth) + min(pixel, 0.45);
        float body = 1.0 - smoothstep(0.6 - 0.4 * blur, 1.0 + blur, distance);
        float rim = 1.0 - smoothstep(0.02, blur, abs(distance - 0.85));
        float facing = dot(radial, light) / radius;
        float glint = rim * smoothstep(0.16, 0.76, facing);
        float shade = rim * smoothstep(0.0, 0.82, -facing);
        float inside = smoothstep(0.0, radius, depth) * smoothstep(0.0, radius, path - depth);
        float visibility = inside * exp(-0.28 * max(0.0, depth)) * (1.0 - smoothstep(0.65, 1.65, pixel));
        return vec2(glint, 0.32 * shade + 0.06 * body) * visibility;
      }

      float pigmentFleck(vec3 start, vec3 ray, float path) {
        vec3 stretch = vec3(9.0, 24.0, 17.0);
        vec3 offset = (start - vec3(0.42, 0.12, -0.38)) * stretch;
        vec3 direction = ray * stretch;
        float depth = clamp(-dot(offset, direction) / dot(direction, direction), 0.0, path);
        return 1.0 - smoothstep(0.18, 1.0, length(offset + depth * direction));
      }
    ` + shader.fragmentShader.replace('#include <lights_fragment_end>', `
      #include <lights_fragment_end>
      float grazing = 1.0 - saturate(dot(normal, normalize(vViewPosition)));
      vec3 rim = ${animated ? 'mix(uRimFilter, uNextRim, uPaintFlow)' : 'uRimFilter'};
      reflectedLight.indirectSpecular *= mix(vec3(1.0), rim, smoothstep(0.18, 0.75, grazing));
    `).replace(
      '#include <transmission_fragment>',
      ShaderChunk.transmission_fragment.replace('vec4 transmitted =', `
        vec3 p = vCastPosition;
        mat3 toLocal = transpose(mat3(modelMatrix));
        vec3 ray = refract(-normalize(toLocal * v), normalize(toLocal * n), 1.0 / material.ior);
        material.thickness = pathThroughCast(p, ray);
        vec3 dyeDensity = uDyeDensity;
        float seam = 0.;
        ${animated ? pigmentRefraction : ''}
        float opticalDepth = material.thickness / material.attenuationDistance;
        float haze = 1.0 - exp(-opticalDepth * 0.22);
        float castModelScale = length(modelMatrix[0].xyz);
        material.attenuationDistance *= castModelScale;
        float transmissionRoughness = mix(material.roughness, 0.21, haze);
        vec4 transmitted =`).replace('n, v, material.roughness,', 'n, v, transmissionRoughness,')
        .replace('material.transmissionAlpha = mix', `
          float stain = 0.0;
          for (int step = 0; step < 6; step++) {
            vec3 point = p + ray * material.thickness * ((float(step) + 0.5) / 6.0);
            stain += dyeConcentration(point / uCastScale);
          }
          transmitted.rgb *= exp(-opticalDepth * (stain / 6.0) * dyeDensity) * (1.0 - .22 * seam);
          vec3 start = p / uCastScale;
          float path = material.thickness / uCastScale;
          vec3 light = normalize(toLocal * vec3(-0.8, 0.6, 0.25));
          vec2 bubbles = internalBubble(start, ray, path, light, vec3(-0.45, 0.31, 0.55), 0.043);
          bubbles += internalBubble(start, ray, path, light, vec3(0.28, -0.27, 0.12), 0.058);
          bubbles += internalBubble(start, ray, path, light, vec3(-0.12, -0.39, -0.61), 0.031);
          transmitted.rgb *= 1.0 - bubbles.y - 0.085 * pigmentFleck(start, ray, path);
          // Approximate the tinted skin at the thinnest corners, as in the lab study.
          float skinDepth = 0.22 * uCastScale * exp(-material.thickness * 2.5 / uCastScale);
          transmitted.rgb *= volumeAttenuation(skinDepth * castModelScale,
            material.attenuationColor, material.attenuationDistance);
          // An internal glint stays legible even where the transmitted background is dark.
          vec3 bubbleLight = 0.10 * sqrt(material.attenuationColor);
          transmitted.rgb += bubbleLight * bubbles.x;
          material.transmissionAlpha = mix
        `),
    );
  };
  const gold = new MeshStandardMaterial({
    color: '#d49b38', metalness: 0.69, roughness: 0.33, map: shapeModel ? null : map,
    transparent: !shapeModel, alphaTest: shapeModel ? 0 : 0.28,
  });
  if (animated && !shapeModel) gold.onBeforeCompile = shader => {
    shader.uniforms.uInk = effects.ink;
    shader.uniforms.uGlint = effects.glint;
    shader.fragmentShader = numeralUniforms + shader.fragmentShader
      .replace('#include <alphatest_fragment>', '#include <alphatest_fragment>\n' + numeralDissolve)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' + numeralHighlight);
  };
  scene.traverse(node => {
    if (!(node instanceof Mesh)) return;
    node.material.dispose();
    node.material = engravingMeshes.has(node) ? gold : surface;
  });
  markings.forEach((marking, index) => {
    const normal = normals[index];
    const up = new Vector3(...marking.up);
    const right = new Vector3().crossVectors(up, normal);
    const geometry = new PlaneGeometry(marking.size, marking.size);
    const uv = geometry.getAttribute('uv');
    const cell = labels.indexOf(marking.label);
    for (let i = 0; i < uv.count; i++) {
      uv.setXY(i, (cell % 8 + uv.getX(i)) / 8, (3 - Math.floor(cell / 8) + uv.getY(i)) / 4);
    }
    const numeral = new Mesh(geometry, gold);
    numeral.position.set(...marking.center);
    numeral.quaternion.setFromRotationMatrix(new Matrix4().makeBasis(right, up, normal));
    scene.add(numeral);
  });

  return {
    scene,
    normals,
    effects,
    paintProgress: paint.uPaintFlow,
    texture: map,
    setShell(shell: DiceConfig['shell']) {
      const [r, g, b] = rimFilters[shell];
      rimFilter.set(r, g, b);
      setDye(dyeDensity, surface.attenuationColor.set(castTints[shell]));
      surface.attenuationDistance = distance(shell);
      paint.uPaintFlow.value = 0;
    },
    preparePaint(shell: DiceConfig['shell']) {
      const [r, g, b] = rimFilters[shell];
      setDye(paint.uNextDye.value, paint.uNextTint.value.set(castTints[shell]));
      paint.uNextRim.value.set(r, g, b);
      paint.uNextDistance.value = distance(shell);
      paint.uFlowDirection.value = shell === '#196641' || shell === '#215BA8' ? -1 : 1;
    },
    setFont(texture: Texture) {
      gold.map?.dispose();
      gold.map = texture;
    },
    dispose() {
      scene.traverse(node => {
        if (node instanceof Mesh) node.geometry.dispose();
      });
      surface.dispose();
      gold.dispose();
      gold.map?.dispose();
      if(shapeModel)map.dispose();
    },
  };
}
