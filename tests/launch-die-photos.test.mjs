import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { launchDiePhotos } from '../src/content/launchDiePhotos.ts';
import { mediaForSet, mediaForDieType } from '../src/lib/catalogMedia.ts';
import { readyMadeSets } from '../src/lib/setPrototype.ts';

test('85 real views cover six sets without inventing red-green or a red-white percentile die', () => {
  assert.equal(launchDiePhotos.length, 85);
  assert.equal(new Set(launchDiePhotos.map(p => p.source.name)).size, 85);
  assert.equal(new Set(launchDiePhotos.map(p => p.src)).size, 85);
  assert.equal(new Set(launchDiePhotos.map(p => p.setId + ':' + p.diceType)).size, 41);
  for (const photo of launchDiePhotos) {
    const file = readFileSync(new URL('../public' + photo.src, import.meta.url));
    assert.equal(file.subarray(8, 12).toString(), 'WEBP');
    assert.match(photo.source.sha256, /^[a-f0-9]{64}$/);
    assert.ok(readyMadeSets.find(set => set.id === photo.setId)?.dice.includes(photo.diceType));
  }
  for (const set of readyMadeSets) for (const type of set.dice) {
    const photos = mediaForSet(set, type).photos;
    const own = launchDiePhotos.filter(photo => photo.setId === set.id && photo.diceType === type);
    assert.equal(photos.filter(p => p.asset.id.startsWith('launch-die-')).length, own.length);
    if (own.length) assert.equal(photos[0].relation.kind, 'verified-set');
    for (const photo of own) assert.ok(mediaForDieType(type).some(p => p.asset.src === photo.src));
  }
  assert.deepEqual(mediaForSet(readyMadeSets.find(set => set.id === 'red-white'), 'd%'), { photos: [], videos: [] });
});
