import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { launchDiePhotos } from '../src/content/launchDiePhotos.ts';
import { diePhotoBackgrounds, diePhotoSource, hasDiePhotoCutout } from '../src/lib/diePhotoBackground.ts';

test('85 confirmed close-ups each have one alpha WebP shared by all three backdrops', () => {
  const sources = new Set();
  for (const { src, width, height } of launchDiePhotos) {
    assert.ok(hasDiePhotoCutout(src));
    assert.deepEqual(diePhotoSource(src, 'original'), { src, background: 'original' });
    const isolated = diePhotoSource(src, 'transparent').src;
    assert.notEqual(isolated, src);
    for (const background of ['transparent', 'white', 'black']) {
      assert.deepEqual(diePhotoSource(src, background), { src: isolated, background });
    }
    sources.add(isolated);
    const file = readFileSync(new URL('../public' + isolated, import.meta.url));
    assert.equal(file.subarray(8, 16).toString(), 'WEBPVP8X');
    assert.ok(file[20] & 0x10, 'WebP has an alpha channel');
    assert.equal(file.readUIntLE(24, 3) + 1, width);
    assert.equal(file.readUIntLE(27, 3) + 1, height);
  }
  assert.equal(sources.size, 85);
});

test('set covers and unassigned pictures are never represented as cutout photos', () => {
  for (const src of ['/launch-2026/red.webp', '/photos/launch-2026/dice/red-white/d%.webp', '/photos/launch-2026/dice/unknown.jpg']) {
    assert.equal(hasDiePhotoCutout(src), false);
    for (const { id } of diePhotoBackgrounds) assert.deepEqual(diePhotoSource(src, id), { src, background: 'original' });
  }
});
