import test from 'node:test';
import assert from 'node:assert/strict';
import { DataTexture, DataUtils, RGBAFormat, HalfFloatType } from 'three';
import { createStudioEnvironment } from '../src/lib/studioEnvironment.ts';

test('studio adds high-resolution light panels without mutating the source',()=>{
  const pixels=new Uint16Array(8*4*4).fill(DataUtils.toHalfFloat(.1));
  const source=new DataTexture(pixels,8,4,RGBAFormat,HalfFloatType);
  const studio=createStudioEnvironment(source,128);
  assert.equal(studio.image.width,128);assert.equal(studio.image.height,64);
  assert.ok(studio.image.data.some((value,i)=>i%4!==3&&DataUtils.fromHalfFloat(value)>1));
  assert.ok(pixels.every(value=>value===DataUtils.toHalfFloat(.1)));
  assert.equal(studio.image.data[3],DataUtils.toHalfFloat(1));
  studio.dispose();source.dispose();
});
