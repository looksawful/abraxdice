import test from 'node:test';
import assert from 'node:assert/strict';
import { DataTexture, DataUtils, RGBAFormat, HalfFloatType } from 'three';
import { createStudioEnvironment, TWIN_STRIPS } from '../src/lib/studioEnvironment.ts';
import { colorRimLight } from '../src/lib/rimLight.ts';

test('Twin Strips has two tall narrow dominant highlights and dark surround',()=>{
  const source=new DataTexture(new Uint16Array(8*4*4).fill(DataUtils.toHalfFloat(.1)),8,4,RGBAFormat,HalfFloatType);
  const map=createStudioEnvironment(source,512);
  const at=(u,v)=>DataUtils.fromHalfFloat(map.image.data[(Math.floor(v*256)*512+Math.floor(u*512))*4]);
  for(const strip of TWIN_STRIPS.strips){
    assert.ok(strip.ry/2>strip.rx*3,'angular aspect ratio is vertical');
    assert.ok(at(strip.u,strip.v)>2,'bright core');
    assert.ok(at(strip.u,strip.v+strip.ry*.6)>2,'long highlight');
    assert.ok(at(strip.u+strip.rx*1.5,strip.v)<.35,'narrow highlight');
  }
  assert.equal(TWIN_STRIPS.strips.length,2);
  assert.ok(at(.5,.8)<.1,'dark ambient');
  assert.ok(TWIN_STRIPS.fill<.5);
  map.dispose();source.dispose();
});

test('colored rear strip follows studio positions while the key stays neutral',()=>{
  const source=new DataTexture(new Uint16Array(8*4*4).fill(DataUtils.toHalfFloat(.1)),8,4,RGBAFormat,HalfFloatType);
  const map=createStudioEnvironment(source,512);
  const red=colorRimLight(map,'#A62D35');
  const greenAt=(texture,p)=>DataUtils.fromHalfFloat(texture.image.data[(Math.floor(p.v*256)*512+Math.floor(p.u*512))*4+1]);
  const [key,rear]=TWIN_STRIPS.strips;
  assert.ok(greenAt(red,rear)<greenAt(map,rear)*.5);
  assert.ok(greenAt(red,key)>greenAt(map,key)*.98);
  source.dispose();map.dispose();red.dispose();
});
