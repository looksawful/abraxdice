import { DataTexture, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping, RGBAFormat, UnsignedByteType, type MeshStandardMaterial } from 'three';

// Shared periodic tangent-slope / roughness map. No UVs or baked lighting.
// R,G = signed height gradient; B = local roughness variation.
export function createMicrofinish(size = 128) {
  const height = new Float32Array(size * size);
  const data = new Uint8Array(size * size * 4);
  let seed = 0x5c41b29;
  const random = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
  const phases = Array.from({length: 3}, () => random() * Math.PI * 2);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const u = x / size * Math.PI * 2, v = y / size * Math.PI * 2;
    const scratch = Math.pow(.5 + .5 * Math.sin(2*u + 7*v + phases[0] + .6*Math.sin(3*u-2*v)), 24);
    const fine = Math.sin(23*u + 19*v + phases[1]) * Math.sin(17*u - 13*v + phases[2]);
    height[y * size + x] = .13 * scratch + .025 * fine + .035 * (random() - .5);
  }
  const at = (x: number,y: number) => height[((y+size)%size)*size+(x+size)%size];
  const byte = (value: number) => Math.round(Math.max(0,Math.min(1,value))*255);
  for (let y=0;y<size;y++) for(let x=0;x<size;x++){
    const i=(y*size+x)*4;
    data[i]=byte(.5+(at(x+1,y)-at(x-1,y))*2);
    data[i+1]=byte(.5+(at(x,y+1)-at(x,y-1))*2);
    data[i+2]=byte(.5+(at(x,y)-.035)*2);
    data[i+3]=255;
  }
  const map=new DataTexture(data,size,size,RGBAFormat,UnsignedByteType);
  map.wrapS=map.wrapT=RepeatWrapping;
  map.magFilter=LinearFilter;map.minFilter=LinearMipmapLinearFilter;
  map.generateMipmaps=true;map.needsUpdate=true;
  return map;
}

let shared: DataTexture | undefined;
let users=0;
export function acquireMicrofinish() {
  const texture=shared??=createMicrofinish();
  users++;
  let released=false;
  return {texture,release(){if(released)return;released=true;if(--users===0){texture.dispose();shared=undefined;}}};
}

const sampling = `
varying vec3 vFinishPosition;
uniform sampler2D uMicrofinish;
vec4 sampleFinish(vec3 p, vec3 weights) {
  vec3 x = texture2D(uMicrofinish, p.yz).rgb;
  vec3 y = texture2D(uMicrofinish, p.xz).rgb;
  vec3 z = texture2D(uMicrofinish, p.xy).rgb;
  vec3 gradient = vec3(0.,x.r-.5,x.g-.5)*weights.x
                + vec3(y.r-.5,0.,y.g-.5)*weights.y
                + vec3(z.r-.5,z.g-.5,0.)*weights.z;
  return vec4(gradient,dot(vec3(x.b,y.b,z.b),weights)-.5);
}
`;

/** Keep microfinish in the reflection path; the approved transmission is untouched. */
export function applyMicrofinish(material: MeshStandardMaterial, texture: DataTexture, resin: boolean) {
  const compile=material.onBeforeCompile.bind(material);
  const cacheKey=material.customProgramCacheKey();
  material.customProgramCacheKey=()=>cacheKey+':microfinish-v1:'+ (resin?'resin':'ink');
  material.onBeforeCompile=(shader,renderer)=>{
    compile(shader,renderer);
    shader.uniforms.uMicrofinish={value:texture};
    shader.vertexShader='varying vec3 vFinishPosition;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\nvFinishPosition = position;');
    shader.fragmentShader=sampling+shader.fragmentShader.replace('#include <normal_fragment_maps>',`
      #include <normal_fragment_maps>
      vec3 finishBaseNormal = normal;
      vec3 finishDX = dFdx(vFinishPosition), finishDY = dFdy(vFinishPosition);
      vec3 finishCross = cross(finishDX,finishDY);
      vec3 finishWeights = abs(finishCross/max(length(finishCross),1e-12));
      finishWeights *= finishWeights;
      finishWeights *= finishWeights;
      finishWeights /= max(dot(finishWeights,vec3(1.)),.00001);
      vec4 microFinish = sampleFinish(vFinishPosition * ${resin?'3.0':'5.0'},finishWeights);
      vec3 finishViewDX = dFdx(-vViewPosition), finishViewDY = dFdy(-vViewPosition);
      vec3 finishR1 = cross(finishViewDY,normal), finishR2 = cross(normal,finishViewDX);
      float finishDet = dot(finishViewDX,finishR1);
      vec3 finishGrad = sign(finishDet) * (
        dot(microFinish.xyz,finishDX/max(length(finishDX),1e-8))*finishR1*length(finishViewDX) +
        dot(microFinish.xyz,finishDY/max(length(finishDY),1e-8))*finishR2*length(finishViewDY)
      ) / max(abs(finishDet),1e-10);
      finishGrad /= max(1.,length(finishGrad));
      normal = normalize(normal - finishGrad * ${resin?'0.035':'0.085'});
    `).replace('#include <lights_physical_fragment>',`
      #include <lights_physical_fragment>
      float finishBaseRoughness = material.roughness;
      material.roughness = clamp(finishBaseRoughness ${resin?'- .012':'- .015'} + microFinish.w * ${resin?'.045':'.14'},.0525,1.);
    `);
    if(resin) {
      // castDice expands the standard transmission chunk before this patch.
      shader.fragmentShader=shader.fragmentShader.replace(
        'material.transmission = transmission;',
        'normal = finishBaseNormal;\nmaterial.roughness = finishBaseRoughness;\nmaterial.transmission = transmission;');
    }
  };
}
