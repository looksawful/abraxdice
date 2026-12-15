import { TextureLoader, RepeatWrapping, LinearFilter, LinearMipmapLinearFilter, NoColorSpace, type Texture, type MeshStandardMaterial } from 'three';
import { acquireMicrofinish, applyMicrofinish } from './microfinish.ts';

type Tier='mobile'|'desktop';
type FinishPair={normal:Texture;surface:Texture};
type Maps={resin:FinishPair;ink:FinishPair};
type Lease={maps:Maps;release:()=>void};
export const finishTier=(small:boolean):Tier=>small?'mobile':'desktop';

export function createBakedFinishCache(load:(url:string)=>Promise<Texture>){
  const entries=new Map<string,{promise:Promise<Maps>;users:number}>();
  return {async acquire(base:string,tier:Tier):Promise<Lease>{
    const key=base+'/materials/cast-v1'+(tier==='mobile'?'/mobile':'');
    let entry=entries.get(key);
    if(!entry){
      const promise=(async()=>{
        const settled=await Promise.allSettled(['resin-normal','resin-surface','ink-normal','ink-surface'].map(name=>load(key+'/'+name+'.png')));
        const textures=settled.flatMap(r=>r.status==='fulfilled'?[r.value]:[]);
        const failure=settled.find(r=>r.status==='rejected');
        if(failure){textures.forEach(t=>t.dispose());throw failure.reason;}
        for(const t of textures){
          t.colorSpace=NoColorSpace;t.wrapS=t.wrapT=RepeatWrapping;
          t.anisotropy=16;t.magFilter=LinearFilter;t.minFilter=LinearMipmapLinearFilter;t.generateMipmaps=true;t.flipY=true;t.needsUpdate=true;
        }
        return {resin:{normal:textures[0],surface:textures[1]},ink:{normal:textures[2],surface:textures[3]}};
      })();
      entry={promise,users:0};entries.set(key,entry);
    }
    const current=entry;current.users++;
    let maps:Maps;
    try{maps=await current.promise;}catch(e){if(entries.get(key)===current)entries.delete(key);throw e;}
    let released=false;
    return {maps,release(){if(released)return;released=true;if(--current.users===0){
      if(entries.get(key)===current)entries.delete(key);
      for(const pair of [maps.resin,maps.ink]){pair.normal.dispose();pair.surface.dispose();}
    }}};
  }};
}
const cache=createBakedFinishCache(url=>new TextureLoader().loadAsync(url));
export async function acquireCastFinish(base:string){
  const small=typeof window!=='undefined'&&window.matchMedia('(max-width: 767px), (pointer: coarse)').matches;
  try{
    const finish=await cache.acquire(base,finishTier(small));
    return {apply:(m:MeshStandardMaterial,resin:boolean)=>applyBakedFinish(m,resin?finish.maps.resin:finish.maps.ink,resin),release:finish.release};
  }catch(error){
    console.warn('Baked dice finish unavailable; using procedural fallback',error);
    const finish=acquireMicrofinish();
    return {apply:(m:MeshStandardMaterial,resin:boolean)=>applyMicrofinish(m,finish.texture,resin),release:finish.release};
  }
}

// Source bake is Blender Z-up, one tile per three model units.
// Reorient each projection's tangent-space slope.
const sampling= /* glsl */ `
varying vec3 vFinishPosition;
uniform sampler2D uMicrofinish;
uniform sampler2D uFinishSurface;
vec2 bakedSlope(vec2 uv) {
  vec3 n=texture2D(uMicrofinish,uv).rgb*2.-1.;
  return n.xy/max(n.z,.25);
}
vec3 sampleBakedFinish(vec3 p, vec3 w, vec3 signs, out vec2 surfaceData){
  vec2 x=vec2(p.y*signs.x,p.z)+.5;
  vec2 y=vec2(-p.x*signs.y,p.z)+.5;
  vec2 z=vec2(p.x*signs.z,p.y)+.5;
  vec2 nx=bakedSlope(x),ny=bakedSlope(y),nz=bakedSlope(z);
  vec3 b=vec3(0.,nx.x*signs.x,nx.y)*w.x+
         vec3(-ny.x*signs.y,0.,ny.y)*w.y+
         vec3(nz.x*signs.z,nz.y,0.)*w.z;
  surfaceData=texture2D(uFinishSurface,x).gb*w.x+
              texture2D(uFinishSurface,y).gb*w.y+
              texture2D(uFinishSurface,z).gb*w.z;
  return vec3(b.x,b.z,-b.y);
}
`;
export function applyBakedFinish(material:MeshStandardMaterial,maps:FinishPair,resin:boolean){
  const compile=material.onBeforeCompile.bind(material);
  const cacheKey=material.customProgramCacheKey();
  material.customProgramCacheKey=()=>cacheKey+':baked-finish-v1:'+(resin?'resin':'ink');
  material.onBeforeCompile=(shader,renderer)=>{
    compile(shader,renderer);
    shader.uniforms.uMicrofinish={value:maps.normal};
    shader.uniforms.uFinishSurface={value:maps.surface};
    shader.vertexShader='varying vec3 vFinishPosition;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvFinishPosition = position;');
    shader.fragmentShader=sampling+shader.fragmentShader.replace('#include <normal_fragment_maps>',`
      #include <normal_fragment_maps>
      vec3 finishBaseNormal = normal;
      vec3 dx=dFdx(vFinishPosition),dy=dFdy(vFinishPosition);
      vec3 localN=cross(dx,dy);
      localN/=max(length(localN),1e-12);
      if(!gl_FrontFacing)localN=-localN;
      vec3 bp=vec3(vFinishPosition.x,-vFinishPosition.z,vFinishPosition.y)/3.;
      vec3 bn=vec3(localN.x,-localN.z,localN.y);
      vec3 weights=pow(abs(bn),vec3(4.));
      weights/=max(dot(weights,vec3(1.)),1e-8);
      vec2 finishSample;
      vec3 slope=sampleBakedFinish(bp,weights,sign(bn+vec3(1e-8)),finishSample);
      vec3 vx=dFdx(-vViewPosition),vy=dFdy(-vViewPosition);
      vec3 r1=cross(vy,normal),r2=cross(normal,vx);
      float det=dot(vx,r1);
      vec3 perturb=sign(det)*(dot(slope,dx/max(length(dx),1e-8))*r1*length(vx)+
        dot(slope,dy/max(length(dy),1e-8))*r2*length(vy))/max(abs(det),1e-10);
      perturb/=max(1.,length(perturb));
      normal=normalize(normal+perturb*${resin?'1.0':'0.85'});
    `).replace('#include <lights_physical_fragment>',`
      ${resin?'':'metalnessFactor = metalnessFactor > .01 ? clamp(finishSample.y + metalnessFactor - .91, 0., 1.) : 0.;'}
      #include <lights_physical_fragment>
      float finishBaseRoughness = material.roughness;
      material.roughness=clamp(finishBaseRoughness+finishSample.x-${resin?'.105':'.46'},.0525,1.);
    `);
    if(resin)shader.fragmentShader=shader.fragmentShader.replace('material.transmission = transmission;',
      'normal = finishBaseNormal;\nmaterial.roughness = finishBaseRoughness;\nmaterial.transmission = transmission;');
  };
}
