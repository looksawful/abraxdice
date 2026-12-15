import test from 'node:test';
import assert from 'node:assert/strict';
import { grainientSize, grainientPalette } from '../src/lib/grainient.ts';

test('atmosphere never renders more than its pixel budget', () => {
  for (const [w,h,dpr] of [[1440,900,2],[390,844,3],[3840,2160,2],[0,0,1]]) {
    const size = grainientSize(w,h,dpr);
    assert.ok(size.width >= 1 && size.height >= 1);
    assert.ok(size.width * size.height <= 360000);
    if(w>0 && h>0) assert.ok(Math.abs(size.width/size.height - w/h)<0.02);
  }
});
test('atmosphere palette preserves the theme pigment and shade, deriving the third stop', () => {
  const pigment = [0.314,0.035,0.039], shade = [0.04,0.03,0.03];
  const colors = grainientPalette(pigment, shade);
  assert.deepEqual(colors[0], pigment);
  assert.deepEqual(colors[2], shade);
  for (let i=0;i<3;i++) assert.ok(colors[1][i]>=Math.min(pigment[i],shade[i]) && colors[1][i]<=Math.max(pigment[i],shade[i]));
});