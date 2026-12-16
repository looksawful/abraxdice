import test from 'node:test';
import assert from 'node:assert/strict';
import { grainientSize, grainientPalette, createAtmosphereClock, atmosphereTime } from '../src/lib/grainient.ts';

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
test('atmosphere follows actual signed orbit movement across the seam and stops at rest', () => {
  const host = {};
  const publish = createAtmosphereClock(host);
  const tau = 2*Math.PI;
  publish(tau-.01);
  const start = atmosphereTime(host);
  publish(.01);
  const forward = atmosphereTime(host);
  assert.ok(forward>start && forward-start<.2);
  publish(.01);
  assert.equal(atmosphereTime(host),forward);
  publish(tau-.01);
  assert.ok(Math.abs(atmosphereTime(host)-start)<1e-8);
  publish(tau-.01,.2);
  assert.ok(atmosphereTime(host)>start);
  const frozen = atmosphereTime(host);
  publish(2,0,true);
  assert.equal(atmosphereTime(host),frozen);
  const reload = createAtmosphereClock(host);
  reload(0);
  assert.equal(atmosphereTime(host),frozen);
});