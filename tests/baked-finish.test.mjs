import test from 'node:test';
import assert from 'node:assert/strict';
import { Texture, MeshStandardMaterial, ShaderChunk, RepeatWrapping, NoColorSpace } from 'three';
import { createBakedFinishCache, applyBakedFinish, finishTier } from '../src/lib/bakedFinish.ts';

test('baked texture pairs are shared, isolated by tier and released once',async()=>{
  let loads=0,disposals=0;
  const cache=createBakedFinishCache(async url=>{loads++;const t=new Texture();t.name=url;t.addEventListener('dispose',()=>disposals++);return t;});
  const [a,b]=await Promise.all([cache.acquire('/base','mobile'),cache.acquire('/base','mobile')]);
  assert.equal(loads,4);
  assert.equal(a.maps.resin.normal,b.maps.resin.normal);
  assert.match(a.maps.ink.surface.name,/\/base\/materials\/cast-v1\/mobile\/ink-surface.png/);
  assert.equal(a.maps.resin.normal.wrapS,RepeatWrapping);
  assert.equal(a.maps.resin.normal.colorSpace,NoColorSpace);
  assert.equal(a.maps.resin.normal.anisotropy,16);
  assert.equal(a.maps.ink.surface.anisotropy,16);
  a.release();a.release();assert.equal(disposals,0);
  b.release();assert.equal(disposals,4);
  const c=await cache.acquire('/base','desktop');assert.equal(loads,8);c.release();
});
test('failed loading releases all successful partial textures',async()=>{
  let disposed=0;
  const cache=createBakedFinishCache(async url=>{if(url.includes('ink-normal'))throw Error('missing');const t=new Texture();t.addEventListener('dispose',()=>disposed++);return t;});
  await assert.rejects(cache.acquire('','desktop'),/missing/);
  assert.equal(disposed,3);
});
test('separate baked finish uses normal and surface maps and preserves the transmission seam',()=>{
  const maps={normal:new Texture(),surface:new Texture()};
  for(const resin of [true,false]){
    const m=new MeshStandardMaterial();applyBakedFinish(m,maps,resin);
    const shader={uniforms:{},vertexShader:'#include <begin_vertex>',fragmentShader:'#include <normal_fragment_maps>\n#include <lights_physical_fragment>\n'+ShaderChunk.transmission_fragment};
    m.onBeforeCompile(shader,{});
    assert.equal(shader.uniforms.uMicrofinish.value,maps.normal);
    assert.equal(shader.uniforms.uFinishSurface.value,maps.surface);
    assert.match(shader.fragmentShader,/sampleBakedFinish/);
    if(resin)assert.match(shader.fragmentShader,/normal = finishBaseNormal;\s*material.roughness = finishBaseRoughness;\s*material.transmission = transmission;/);
    else assert.match(shader.fragmentShader,/metalnessFactor.*finishSample/);
  }
  assert.equal(finishTier(true),'mobile');assert.equal(finishTier(false),'desktop');
});