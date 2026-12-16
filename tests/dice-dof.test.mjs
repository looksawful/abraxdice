import test from 'node:test';
import assert from 'node:assert/strict';
import { circleOfConfusion, dofQuality } from '../src/lib/diceDof.ts';

test('sharp focal band, increasing blur in both directions, bounded radius',()=>{
  const radius=(z)=>circleOfConfusion(z,3,.2,16);
  assert.equal(radius(3),0);
  assert.equal(radius(2.85),0);
  assert.equal(radius(3.15),0);
  assert.ok(radius(1.5)>radius(2.5));
  assert.ok(radius(5)>radius(3.5));
  assert.ok(radius(1.5)>radius(4.5),'near objects blur more at equal distance');
  assert.ok(radius(.01)<=16);
  assert.equal(radius(3),0);
});
test('quality reduces samples and resolution without changing focus',()=>{
  assert.deepEqual(dofQuality(0),{samples:48,scale:.5});
  assert.deepEqual(dofQuality(1),{samples:24,scale:.5});
  assert.deepEqual(dofQuality(2),{samples:12,scale:.5});
});
