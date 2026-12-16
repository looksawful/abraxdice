// Cast optics adapted from AwfulShading (MIT, Ivan Krushinsky).
// See public/models/cast/awfulshading-code-license.txt.
import {
  Color, DataTexture, FloatType, Matrix4, Mesh, MeshPhysicalMaterial, MeshStandardMaterial, PlaneGeometry,
  RGBAFormat, ShaderChunk, SRGBColorSpace, TextureLoader, Vector3, type Texture,
} from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { ConvexHull } from 'three/addons/math/ConvexHull.js';
import { ConvexGeometry } from 'three/addons/geometries/ConvexGeometry.js';
import type { DiceConfig } from './catalog';
import { bodyColors, numeralColors, setModelUrl, type CastShell, type NumeralColor } from './setPrototype.ts';
import { rimFilters } from './rimLight';
import { acquireCastFinish } from './bakedFinish.ts';
import { buildFoilInclusions, foilClusterCount, foilFacetsPerCluster } from './foilInclusions.ts';

import { numeralDissolve, numeralHighlight, numeralUniforms, pigmentRefraction, pigmentUniforms, resinMarbleField } from './diceTransitionShaders';

const castTints = Object.fromEntries(bodyColors.map(color => [color.shell,color.tint])) as Record<CastShell,string>;

const redTint = new Color(castTints['#A62D35']);
const maxPlanes = 36;

// One cell per value, in row-major order. Ten and twenty are shared with D%.
const labels = [
  ...Array.from({ length: 21 }, (_, index) => String(index)),
  '00', '30', '40', '50', '60', '70', '80', '90',
];
type Point = [number, number, number];
type Marking = { normal: Point; center: Point; up: Point; size: number; label: string };

export async function loadNumerals(font: DiceConfig['font'] | 'gothica', basePath: string) {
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

/** Reference body for each D4 form, also used without engraving for the atlas fallback. */
export type CastShapeModel = 'd4-1' | 'd4-3';

function authoredCastPlanes(body: Mesh): number[][] {
  const positions=body.geometry.getAttribute('position');
  const points=Array.from({length:positions.count},(_,i)=>new Vector3().fromBufferAttribute(positions,i));
  const hull=new ConvexHull().setFromPoints(points);
  const planes: number[][]=[];
  for(const face of hull.faces){
    const n=face.normal;
    if (face.area < 1e-6 || face.constant <= 1e-6) continue;
    if(planes.some(p=>p[0]*n.x+p[1]*n.y+p[2]*n.z>.99999 && Math.abs(p[3]-face.constant)<1e-4))continue;
    planes.push([n.x,n.y,n.z,face.constant]);
  }
  if(!planes.length||planes.length>maxPlanes||planes.some(p=>p[3]<=0))throw Error('Unsupported authored convex envelope: '+planes.length+'; min '+Math.min(...planes.map(p=>p[3])));
  return planes;
}

function unengravedCastBody(geometry: Mesh['geometry'], smooth: boolean): ConvexGeometry {
  const positions = geometry.getAttribute('position');
  const points = Array.from({length: positions.count}, (_, i) => new Vector3().fromBufferAttribute(positions, i));
  const body = new ConvexGeometry(points);
  if (!smooth) return body;

  // ConvexGeometry closes the engraving holes, but supplies flat normals.
  const pointKey = (point: Vector3) => `${point.x},${point.y},${point.z}`;
  const sourceIndices = new Map(points.map((point, index) => [pointKey(point), index]));
  const sourceNormals = geometry.getAttribute('normal');
  const hullPositions = body.getAttribute('position');
  const hullNormals = body.getAttribute('normal');
  const point = new Vector3();
  for (let i = 0; i < hullPositions.count; i++) {
    const sourceIndex = sourceIndices.get(pointKey(point.fromBufferAttribute(hullPositions, i)));
    if (sourceIndex === undefined) continue;
    point.fromBufferAttribute(sourceNormals, sourceIndex);
    hullNormals.setXYZ(i, point.x, point.y, point.z);
  }
  return body;
}

// Actual engraved numbers, read from the four planar engraved sides of each authored GLB.
function authoredMarkings(model: CastShapeModel, planes: number[][], engravings: Set<Mesh>): Marking[] {
  const points: Vector3[]=[];
  for(const mesh of engravings){
    const positions=mesh.geometry.getAttribute('position');
    for(let i=0;i<positions.count;i++)points.push(new Vector3().fromBufferAttribute(positions,i));
  }
  return planes.filter(p=>Math.max(Math.abs(p[0]),Math.abs(p[2]))>.94 &&
    (model==='d4-1'?Math.abs(p[1])<.01:p[1]<-.2&&p[1]>-.4)).map(p=>{
    const n=new Vector3(p[0],p[1],p[2]).normalize();
    const up=new Vector3(0,1,0).addScaledVector(n,-n.y).normalize();
    const right=new Vector3().crossVectors(up,n);
    const side=Math.abs(n.x)>Math.abs(n.z)?(n.x>0?0:1):(n.z>0?2:3);
    const label=(model==='d4-1'?['4','1','2','3']:['1','4','3','2'])[side];
    const vertices=points.filter(v=>Math.abs(n.dot(v)-p[3])<.04);
    if(!vertices.length)throw Error('Missing D4 engraving');
    const xs=vertices.map(v=>v.dot(right)),ys=vertices.map(v=>v.dot(up));
    const x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys);
    const center=n.clone().multiplyScalar(p[3]+.0025).addScaledVector(right,(x0+x1)/2).addScaledVector(up,(y0+y1)/2);
    return {normal:n.toArray(),up:up.toArray(),center:center.toArray(),size:Math.max(x1-x0,y1-y0)*1.23,label};
  }).sort((a,b)=>Number(a.label)-Number(b.label));
}

// Rank the actual numbered faces by the area of their engraving floors. The
// beveled faces also bound the resin, but should not be targets for face review.
function engravedFaceFrames(planes: number[][], engravings: Set<Mesh>, count: number) {
  const scores = planes.map(() => 0);
  const a = new Vector3(), b = new Vector3(), c = new Vector3(), center = new Vector3();
  const cross = new Vector3(), edge = new Vector3(), normal = new Vector3();
  for (const mesh of engravings) {
    const positions = mesh.geometry.getAttribute('position'), indices = mesh.geometry.index;
    for (let i = 0; i < (indices?.count ?? positions.count); i += 3) {
      a.fromBufferAttribute(positions, indices?.getX(i) ?? i);
      b.fromBufferAttribute(positions, indices?.getX(i + 1) ?? i + 1);
      c.fromBufferAttribute(positions, indices?.getX(i + 2) ?? i + 2);
      center.copy(a).add(b).add(c).multiplyScalar(1 / 3);
      cross.subVectors(b, a).cross(edge.subVectors(c, a));
      const area = cross.length();
      if (area < 1e-8) continue;
      planes.forEach((plane, index) => {
        normal.set(plane[0], plane[1], plane[2]);
        const depth = plane[3] - normal.dot(center);
        const facing = normal.dot(cross);
        if (depth > -.01 && depth < .18 && facing > area * .985) scores[index] += facing;
      });
    }
  }
  const ranked = planes.map(([x, y, z], i) => ({ normal: new Vector3(x, y, z), score: scores[i] }))
    .filter(face => face.score > 0).sort((a, b) => b.score - a.score);
  const faces: Vector3[] = [];
  for (const {normal} of ranked) {
    if (!faces.some(n => n.dot(normal) > .985)) faces.push(normal);
    if (faces.length === count) break;
  }
  if (faces.length !== count) throw Error('Missing numbered faces in authored cast');
  // Deterministic order across exports; these labels are frame IDs, not pip values.
  return faces.sort((a, b) => b.y - a.y || b.x - a.x || b.z - a.z).map((normal, index) => {
    const up = Math.abs(normal.y) > .95 ? new Vector3(0, 0, -1) : new Vector3(0, 1, 0);
    return {normal: normal.toArray(), up: up.addScaledVector(normal, -up.dot(normal)).normalize().toArray(), label: 'face-' + (index + 1)};
  });
}

export async function loadCastDie(config: Omit<DiceConfig,'shell' | 'font'> & {shell: CastShell; font: DiceConfig['font'] | 'gothica'}, basePath: string, onAssetReady?: () => void, animated = false, shapeModel?: CastShapeModel, engravedModel?: string | null) {
  const report = <T,>(asset: Promise<T>) => asset.then(result => {
    onAssetReady?.();
    return result;
  });
  if(shapeModel&&config.shape!=='d4')throw Error('Authored variant requires D4');
  const filename = config.shape === 'd%' ? 'd00' : config.shape;
  const sourceModel = engravedModel ?? shapeModel;
  const usesEngraving = engravedModel === undefined ? Boolean(shapeModel) : engravedModel !== null;
  const modelUrl=sourceModel ? setModelUrl(sourceModel, basePath)
    : `${basePath}/models/cast/${filename}.glb?v=2`;
  const [{ scene }, map] = await Promise.all([
    report(new GLTFLoader().loadAsync(modelUrl)),
    usesEngraving && engravedModel !== undefined ? Promise.resolve(null) : report(loadNumerals(config.font, basePath)),
  ]);
  // The rounded surface has more facets than the optical envelope can use.
  const storedPlanes: unknown = sourceModel ? scene.userData.castPlanes : undefined;
  const roundedCastPlanes = Array.isArray(storedPlanes) && storedPlanes.length > 0 && storedPlanes.length <= maxPlanes
    ? storedPlanes as number[][] : undefined;
  const engravingMeshes=new Set<Mesh>();
  let planes: number[][], markings: Marking[] = [];
  let authoredFrames: ReturnType<typeof engravedFaceFrames> | undefined;
  let authoredBody: Mesh | undefined;
  let originalBody: Mesh['geometry'] | undefined, plainBody: ConvexGeometry | undefined;
  if(sourceModel){
    const bodies: Mesh[]=[];
    scene.traverse(node=>{
      if(!(node instanceof Mesh))return;
      const name=node.material.name;
      if(name.startsWith('Engraving'))engravingMeshes.add(node);
      else if(name.startsWith('Body'))bodies.push(node);
    });
    if(bodies.length!==1||!engravingMeshes.size)throw Error('Authored cast requires body and engraving meshes');
    authoredBody=bodies[0];
    originalBody=authoredBody.geometry;
    planes=roundedCastPlanes ?? authoredCastPlanes(authoredBody);
    if (shapeModel) {
      markings=authoredMarkings(shapeModel,planes,engravingMeshes);
      if(markings.length!==4)throw Error('Expected four D4 markings');
      if (!usesEngraving || engravedModel === undefined) {
        plainBody=unengravedCastBody(originalBody, Boolean(roundedCastPlanes));
        if (!usesEngraving) authoredBody.geometry=plainBody;
      }
    } else {
      authoredFrames=engravedFaceFrames(planes,engravingMeshes,config.shape==='d%' ? 10 : Number(config.shape.slice(1)));
    }
  }else{
    ({castPlanes:planes,markings}=scene.children[0].userData as {castPlanes:number[][];markings:Marking[]});
  }
  const castPlanes = new Float32Array(maxPlanes * 4);
  planes.slice(0, maxPlanes).forEach((plane, index) => castPlanes.set(plane, index * 4));
  // Scale absorption and inclusions relative to the approved D20 inradius.
  const castScale = Math.min(...planes.map(plane => plane[3])) / 1.335319;
  const normals = markings.map(marking => new Vector3(...marking.normal));
  const faceFrames = authoredFrames ?? markings.map(({normal,up,label})=>({normal,up,label}));
  const surface = new MeshPhysicalMaterial({
    color: '#fff1ea', transmission: 1, thickness: 1, flatShading: !roundedCastPlanes,
    roughness: 0.105, ior: 1.52, envMapIntensity: 0.58,
  });
  const rimFilter = new Vector3(1, 1, 1);
  const dyeDensity = new Vector3();
  const effects = { ink: { value: 1 }, glint: { value: 1.7 } };
  const blackBody = { value: 0 };
  const foil = { value: 0 };
  const foilTriangles = { value: null as DataTexture | null };
  const foilBounds = { value: new Float32Array(foilClusterCount*4) };
  const marble = { value: new Vector3() };
  const marbleProfile = (shell: CastShell) => shell === '#A62D36' ? new Vector3(1,0,0) : shell === '#A62D37' ? new Vector3(0,1,0) : new Vector3();
  const paint = {
    uNextTint: { value: new Color() },
    uNextMarble: { value: new Vector3() },
    uNextBlackBody: { value: 0 },
    uNextDye: { value: new Vector3() },
    uNextRim: { value: new Vector3() },
    uNextDistance: { value: 1 },
    uPaintFlow: { value: 0 },
    uFlowDirection: { value: 1 },
  };
  const distance = (shell: CastShell) => castScale * (shell === '#000000' ? 0.97 : 1.32);
  surface.customProgramCacheKey = () => (animated ? 'cast-transition' : 'cast-still') + ':folded-foil';
  surface.onBeforeCompile = shader => {
    shader.uniforms.uCastPlanes = { value: castPlanes };
    shader.uniforms.uRimFilter = { value: rimFilter };
    shader.uniforms.uDyeDensity = { value: dyeDensity };
    shader.uniforms.uCastScale = { value: castScale };
    shader.uniforms.uMarble = marble;
    shader.uniforms.uBlackBody = blackBody;
    shader.uniforms.uFoil = foil;
    shader.uniforms.uFoilTriangles = foilTriangles;
    shader.uniforms.uFoilBounds = foilBounds;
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
      uniform vec3 uMarble;
      uniform float uBlackBody;
      uniform float uFoil;
      uniform sampler2D uFoilTriangles;
      uniform vec4 uFoilBounds[${foilClusterCount}];
      ${animated ? 'uniform vec3 uNextMarble; uniform float uNextBlackBody;' : ''}
      ${animated ? pigmentUniforms : ''}

      ${resinMarbleField}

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

      // Intersect actual folded leaf facets, only within the cast and the two
      // small cluster bounds. A nearest hit avoids adding overlapping gold light.
      bool foilHit(vec3 start, vec3 ray, float path, out vec3 normal, out float depth, out float roughness) {
        depth = path;
        bool found = false;
        for (int cluster = 0; cluster < ${foilClusterCount}; cluster++) {
          vec4 bound = uFoilBounds[cluster];
          vec3 offset = start - bound.xyz;
          float along = clamp(-dot(offset,ray),0.,depth);
          vec3 radial = offset + ray*along;
          if (dot(radial,radial) > bound.w*bound.w) continue;
          for (int facet = 0; facet < ${foilFacetsPerCluster}; facet++) {
            int index = (cluster*${foilFacetsPerCluster}+facet)*3;
            vec4 a = texelFetch(uFoilTriangles,ivec2(index,0),0);
            vec3 e1 = texelFetch(uFoilTriangles,ivec2(index+1,0),0).xyz-a.xyz;
            vec3 e2 = texelFetch(uFoilTriangles,ivec2(index+2,0),0).xyz-a.xyz;
            vec3 p = cross(ray,e2);
            float determinant = dot(e1,p);
            if (abs(determinant) < 1e-7) continue;
            vec3 t = start-a.xyz;
            float u = dot(t,p)/determinant;
            if (u < 0. || u > 1.) continue;
            vec3 q = cross(t,e1);
            float v = dot(ray,q)/determinant;
            if (v < 0. || u+v > 1.) continue;
            float hit = dot(e2,q)/determinant;
            if (hit <= .001 || hit >= depth) continue;
            depth = hit;
            normal = normalize(cross(e1,e2));
            roughness = a.w;
            found = true;
          }
        }
        return found;
      }
      float pigmentFleck(vec3 start, vec3 ray, float path) {
        vec3 stretch = vec3(9.0, 24.0, 17.0);
        vec3 offset = (start - vec3(0.42, 0.12, -0.38)) * stretch;
        vec3 direction = ray * stretch;
        float depth = clamp(-dot(offset, direction) / dot(direction, direction), 0.0, path);
        return 1.0 - smoothstep(0.18, 1.0, length(offset + depth * direction));
      }
    ` + shader.fragmentShader.replace('#include <transmission_pars_fragment>',
      ShaderChunk.transmission_pars_fragment.replace(
        'transmittedLight = getTransmissionSample( refractionCoords, roughness, ior );',
        `
          transmittedLight = getTransmissionSample( refractionCoords, roughness, ior );
          // Three r181 clears the transparent transmission target to white at alpha .5.
          // Reconstruct that uncovered part with the studio radiance instead.
          float castBackgroundCoverage = clamp(2.0 * transmittedLight.a - 1.0, 0.0, 1.0);
          vec3 castTransmissionBackground = vec3(.045);
          #if defined(USE_ENVMAP) && defined(ENVMAP_TYPE_CUBE_UV)
            castTransmissionBackground += .75 * textureCubeUV(envMap,
              envMapRotation * normalize(transmissionRay), max(.12, roughness)).rgb;
          #endif
          transmittedLight.rgb = max(vec3(0.), transmittedLight.rgb - vec3(.5 * (1.0-castBackgroundCoverage)))
            + castTransmissionBackground * (1.0-castBackgroundCoverage);
        `)
    ).replace('#include <color_fragment>', `
      #include <color_fragment>
      vec3 marbleMode = ${animated ? 'mix(uMarble, uNextMarble, uPaintFlow)' : 'uMarble'};
      float whiteVein = marbleMode.x * resinMarble(vCastPosition / uCastScale);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.82,.74,.72), whiteVein);
      float blackBody = ${animated ? 'mix(uBlackBody, uNextBlackBody, uPaintFlow)' : 'uBlackBody'};
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.060, .063, .067), blackBody);
    `).replace('#include <roughnessmap_fragment>', `
      #include <roughnessmap_fragment>
      roughnessFactor = mix(roughnessFactor, .18, blackBody);
    `).replace('#include <lights_fragment_end>', `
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
        if (marbleMode.x + marbleMode.y > .001) {
          vec3 travel = ray * material.thickness;
          float pour = .44 * resinMarble((p + travel * .17) / uCastScale)
            + .35 * resinMarble((p + travel * .49) / uCastScale)
            + .21 * resinMarble((p + travel * .83) / uCastScale);
          material.attenuationColor = mix(material.attenuationColor, vec3(.90,.82,.80), pour * marbleMode.x);
          material.attenuationColor = mix(material.attenuationColor, vec3(.15,.64,.32), pour * marbleMode.y);
        }
        float opticalDepth = material.thickness / material.attenuationDistance;
        float haze = 1.0 - exp(-opticalDepth * 0.22);
        float castModelScale = length(modelMatrix[0].xyz);
        material.attenuationDistance *= castModelScale;
        float transmissionRoughness = mix(material.roughness, 0.21, haze);
        vec4 transmitted =`).replace('n, v, material.roughness,', 'n, v, transmissionRoughness,')
        .replace('material.transmissionAlpha = mix', `
          float stain = 0.0;
          float marbleStain = 0.0;
          for (int step = 0; step < 6; step++) {
            vec3 point = p + ray * material.thickness * ((float(step) + 0.5) / 6.0);
            float concentration = dyeConcentration(point / uCastScale);
            stain += concentration;
            if (marbleMode.x + marbleMode.y > .001) {
              float phase = resinMarble(point / uCastScale);
              marbleStain += concentration * phase;
            }
          }
          vec3 secondDensity = mix(dyeDensity, vec3(.18,.36,1.40), marbleMode.x);
          secondDensity = mix(secondDensity, vec3(2.85,.40,1.65), marbleMode.y);
          vec3 absorbed = ((stain - marbleStain) * dyeDensity + marbleStain * secondDensity) / 6.0;
          transmitted.rgb *= exp(-opticalDepth * absorbed) * (1.0 - .22 * seam);
          transmitted.rgb = mix(transmitted.rgb, vec3(.73,.65,.63), whiteVein * .34);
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
          // Dark and milky areas still transmit light; density carries the tint.
          material.transmission *= 1.0 - .14 * blackBody - .25 * whiteVein;
                    #ifdef USE_ENVMAP
          if (uFoil > .5) {
            vec3 foilNormal;
            float foilDepth, foilRoughness;
            if (foilHit(start,ray,path,foilNormal,foilDepth,foilRoughness)) {
              vec3 flakeNormal = normalize(mat3(viewMatrix * modelMatrix) * foilNormal);
              vec3 flakeView = normalize(mat3(viewMatrix * modelMatrix) * -ray);
              flakeNormal *= dot(flakeNormal,flakeView) < 0. ? -1. : 1.;
              float grazingFoil = pow(1.-abs(dot(flakeNormal,flakeView)),5.);
              vec3 fresnel = mix(vec3(1.,.687,.283),vec3(1.),grazingFoil);
              // Foil remains near the skin in dense resin, and is darker at depth.
              float visibility = exp(-foilDepth*(1.1 + 2.0*blackBody + 2.0*whiteVein));
              transmitted.rgb *= 1.-.78*visibility;
              totalDiffuse *= 1.-.3*visibility;
              totalSpecular += getIBLRadiance(flakeView,flakeNormal,foilRoughness)*fresnel*visibility;
            }
          }
          #endif
          material.transmissionAlpha = mix
        `),
    );
  };
  const gold = new MeshStandardMaterial({
    color: '#d49b38', metalness: 0.69, roughness: 0.33, map,
    transparent: true, alphaTest: 0.28,
  });
  // Render solid ink after transmission, not in the opaque buffer sampled by the resin.
  const engravedGold=sourceModel?new MeshStandardMaterial({
    color:'#d49b38',metalness:.69,roughness:.33,transparent:true,opacity:1,
  }):null;
  if (animated) gold.onBeforeCompile = shader => {
    shader.uniforms.uInk = effects.ink;
    shader.uniforms.uGlint = effects.glint;
    shader.fragmentShader = numeralUniforms + shader.fragmentShader
      .replace('#include <alphatest_fragment>', '#include <alphatest_fragment>\n' + numeralDissolve)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' + numeralHighlight);
  };
  const finish = await acquireCastFinish(basePath);
  finish.apply(surface, true);
  finish.apply(gold, false);
  if (engravedGold) finish.apply(engravedGold, false);
  scene.traverse(node => {
    if (!(node instanceof Mesh)) return;
    node.material.dispose();
    const engraved = engravingMeshes.has(node);
    node.material = engraved && engravedGold ? engravedGold : surface;
    if (engraved) node.visible = usesEngraving;
  });
  const atlasMeshes: Mesh[]=[];
  if (map) markings.forEach((marking, index) => {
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
    numeral.visible=!usesEngraving;
    atlasMeshes.push(numeral);
    scene.add(numeral);
  });

  // Inspection dims the existing shader output; no material replacement or blur pass.
  const inspectDim={value:1};
  if(animated)for(const material of [surface,gold,engravedGold]){
    if(!material)continue;
    const compile=material.onBeforeCompile.bind(material);
    const cacheKey=material.customProgramCacheKey();
    material.onBeforeCompile=(shader,renderer)=>{
      compile(shader,renderer);
      shader.uniforms.uInspectDim=inspectDim;
      shader.fragmentShader='uniform float uInspectDim;\n'+shader.fragmentShader.replace('#include <opaque_fragment>','outgoingLight *= uInspectDim;\n#include <opaque_fragment>');
    };
    material.customProgramCacheKey=()=>cacheKey+':inspection-dim';
  }
  return {
    scene,
    normals,
    setInspectionDim(value:number){inspectDim.value=Math.max(0,Math.min(1,value))},
    faceFrames,
    engraved: usesEngraving,
    effects,
    paintProgress: paint.uPaintFlow,
    get bodyOpacity(){return .14 * blackBody.value},
    setFoil(enabled: boolean) {
      if (enabled && !foilTriangles.value) {
        const {vertices,bounds} = buildFoilInclusions(planes,castScale,config.shape+':'+(shapeModel??''));
        const texture = new DataTexture(vertices,vertices.length/4,1,RGBAFormat,FloatType);
        texture.needsUpdate = true;
        foilTriangles.value = texture;
        foilBounds.value = bounds;
      }
      foil.value = enabled ? 1 : 0;
    },
    texture: map,
    setShell(shell: CastShell) {
      blackBody.value = shell === '#000000' ? 1 : 0;
      paint.uNextBlackBody.value = blackBody.value;
      marble.value.copy(marbleProfile(shell));
      paint.uNextMarble.value.copy(marble.value);
      const [r, g, b] = rimFilters[shell];
      rimFilter.set(r, g, b);
      setDye(dyeDensity, surface.attenuationColor.set(castTints[shell]));
      surface.attenuationDistance = distance(shell);
      paint.uPaintFlow.value = 0;
    },
    preparePaint(shell: CastShell) {
      paint.uNextBlackBody.value = shell === '#000000' ? 1 : 0;
      paint.uNextMarble.value.copy(marbleProfile(shell));
      const [r, g, b] = rimFilters[shell];
      setDye(paint.uNextDye.value, paint.uNextTint.value.set(castTints[shell]));
      paint.uNextRim.value.set(r, g, b);
      paint.uNextDistance.value = distance(shell);
      paint.uFlowDirection.value = shell === '#196641' || shell === '#215BA8' ? -1 : 1;
    },
    setFont(texture: Texture, font?: string) {
      gold.map?.dispose();
      gold.map = texture;
      if(authoredBody&&originalBody&&plainBody){
        const original=font==='nova-flat';
        authoredBody.geometry=original?originalBody:plainBody;
        for(const mesh of engravingMeshes)mesh.visible=original;
        for(const mesh of atlasMeshes)mesh.visible=!original;
      }
    },
    setInk(ink: NumeralColor){
      const {paint,metalness,roughness}=numeralColors.find(color=>color.id===ink)!;
      for(const material of [gold,engravedGold]){
        if(!material)continue;
        material.color.set(paint);
        if(ink==='gold')material.color.setRGB(.92,.68,.30);
        material.metalness=metalness>0?.91:0;material.roughness=metalness>0?.46:roughness;
        material.envMapIntensity=metalness>0?1.8:1;
      }
    },
    dispose() {
      scene.traverse(node => {
        if (node instanceof Mesh) node.geometry.dispose();
      });
      surface.dispose();
      finish.release();
      foilTriangles.value?.dispose();
      gold.dispose();
      gold.map?.dispose();
      engravedGold?.dispose();
      if(authoredBody&&originalBody&&plainBody)(authoredBody.geometry===originalBody?plainBody:originalBody).dispose();
    },
  };
}
