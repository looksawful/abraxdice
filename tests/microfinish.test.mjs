import test from 'node:test';
import assert from 'node:assert/strict';
import { LinearMipmapLinearFilter, RepeatWrapping } from 'three';
import { createMicrofinish, acquireMicrofinish } from '../src/lib/microfinish.ts';

test('shared microfinish is deterministic, periodic and mipmapped',()=>{
  const a=createMicrofinish(), b=createMicrofinish();
  assert.equal(a.image.width,128);
  assert.equal(a.image.height,128);
  assert.deepEqual(a.image.data,b.image.data);
  assert.equal(a.wrapS,RepeatWrapping);
  assert.equal(a.wrapT,RepeatWrapping);
  assert.equal(a.generateMipmaps,true);
  assert.equal(a.minFilter,LinearMipmapLinearFilter);
  for(let c=0;c<3;c++){
    const values=a.image.data.filter((_,i)=>i%4===c);
    assert.ok(new Set(values).size>10);
  }
  a.dispose();b.dispose();
});

test('all casts share one texture until the last owner releases it',()=>{
  const a=acquireMicrofinish(), b=acquireMicrofinish();
  assert.equal(a.texture,b.texture);
  let disposed=0;a.texture.addEventListener('dispose',()=>disposed++);
  a.release();a.release();
  assert.equal(disposed,0);
  b.release();
  assert.equal(disposed,1);
  const c=acquireMicrofinish();
  assert.notEqual(c.texture,a.texture);
  c.release();
});
