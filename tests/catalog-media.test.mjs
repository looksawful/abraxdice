import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { sampleMedia, sampleSeries } from '../src/content/diceSamples.ts';
import { mediaForDieType, mediaForFacet } from '../src/lib/catalogMedia.ts';
import { diceTypes, getDiceShapes } from '../src/lib/setPrototype.ts';

test('the Telegram album has one identity per real photograph and video, preserving its original file', () => {
  const photos = sampleMedia.filter(asset => asset.kind === 'photo');
  const videos = sampleMedia.filter(asset => asset.kind === 'video');
  assert.equal(photos.length, 36);
  assert.equal(videos.length, 4);
  assert.equal(new Set(sampleMedia.map(asset => asset.id)).size, 40);
  assert.equal(new Set(sampleMedia.map(asset => asset.source.sha256)).size, 40);
  for (const asset of sampleMedia) {
    assert.match(asset.source.sha256, /^[a-f0-9]{64}$/);
    assert.ok(asset.source.names.length >= 1);
    assert.equal(asset.source.kind, 'client-telegram');
    assert.ok(asset.src.startsWith('/photos/about-review/'));
    assert.ok(asset.width > 0 && asset.height > 0);
    if (asset.subject.kind === 'dice') {
      assert.ok(sampleSeries[asset.subject.sampleId], asset.id);
      for (const die of asset.subject.dice) {
        assert.ok(getDiceShapes(die.diceType).some(shape => shape.id === die.shape), asset.id);
      }
    } else {
      assert.equal(asset.subject.kind, 'packaging');
      for (const id of asset.subject.contextSampleIds) assert.ok(sampleSeries[id], asset.id);
    }
  }
  assert.equal(photos.filter(asset => asset.subject.kind === 'packaging').length, 4);
});

test('each of seven die types has genuine photo and video evidence, and D4 and percentile variants remain distinct', () => {
  for (const diceType of diceTypes) {
    assert.ok(mediaForDieType(diceType).some(item => item.asset.kind === 'photo'), diceType);
    assert.ok(mediaForDieType(diceType).some(item => item.asset.kind === 'video'), diceType);
  }
  const pyramid = mediaForFacet({ kind: 'shape', die: { diceType: 'd4', shape: 'pyramid' } });
  assert.deepEqual(pyramid.map(item => item.asset.id).sort(), ['photo-15', 'photo-16', 'photo-22']);
  const crystal = mediaForFacet({ kind: 'shape', die: { diceType: 'd4', shape: 'crystal' } });
  assert.ok(crystal.some(item => item.asset.id === 'photo-03'));
  assert.ok(!crystal.some(item => item.asset.id === 'photo-16'));
  const percentile = mediaForDieType('d%');
  assert.ok(percentile.some(item => item.asset.id === 'photo-18'));
  assert.ok(!mediaForDieType('d10').some(item => item.asset.id === 'photo-18'));
});

test('foil has real evidence; possible moss and glitter are not confirmed filler matches', () => {
  const foil = mediaForFacet({ kind: 'filler', id: 'foil' });
  assert.ok(foil.some(item => item.asset.id === 'photo-09' && item.evidence === 'reported'));
  const moss = mediaForFacet({ kind: 'filler', id: 'moss' });
  assert.ok(moss.some(item => item.asset.id === 'photo-29' && item.evidence === 'possible'));
  assert.ok(moss.every(item => item.evidence === 'possible'));
  assert.ok(mediaForFacet({ kind: 'filler', id: 'glow' }).length === 0);
  assert.ok(!mediaForFacet({ kind: 'numeralColor', id: 'black' }).some(item => item.asset.id === 'photo-09'));
});

test('local client media, if installed, has exactly the captured bytes and video poster files', t => {
  const folder = new URL('../public/photos/about-review/', import.meta.url);
  if (!existsSync(folder)) return t.skip('Client originals are local-only and not part of Git');
  for (const asset of sampleMedia) {
    const data = readFileSync(new URL('../public' + asset.src, import.meta.url));
    assert.equal(createHash('sha256').update(data).digest('hex'), asset.source.sha256, asset.id);
    if (asset.kind === 'video') assert.ok(existsSync(new URL('../public' + asset.poster, import.meta.url)), asset.id);
  }
});

import { mediaForSet, dieRepresentation, relatedSetCards, cardsForMedia, catalogOptionsWithMedia } from '../src/lib/catalogMedia.ts';
import { bodyColors, numeralColors, numeralFonts, fillers, readyMadeSets, createSetDraft, setForm } from '../src/lib/setPrototype.ts';

test('a card receives only the explicitly related sample series, not adjacent stock photos', () => {
  const blue = readyMadeSets.find(set => set.id === 'demo-4');
  const gallery = mediaForSet(blue);
  assert.deepEqual(gallery.photos.map(item => item.asset.id).sort(), ['photo-01', 'photo-19', 'photo-20']);
  assert.deepEqual(gallery.videos.map(item => item.asset.id), ['video-04']);
  assert.equal(gallery.photos[0].asset.id, 'photo-01');
  assert.equal(gallery.photos[0].relation.kind, 'style-reference');
  assert.ok(gallery.photos[0].relation.matching.includes('bodyColor'));
  assert.ok(gallery.photos[0].relation.different.includes('numeralFont'));
  assert.ok(gallery.photos[0].relation.different.includes('numeralColor'));
  assert.ok(gallery.photos.every(item => item.relation.kind !== 'verified-set'));
  assert.deepEqual(relatedSetCards('blue-nova-white').map(item => item.product.id), ['demo-4']);
  assert.ok(cardsForMedia('photo-11').some(item => item.product.id === 'demo-4' && item.context === 'packaging'));
  for (const asset of sampleMedia) assert.ok(cardsForMedia(asset.id).length > 0, asset.id);
  for (const product of readyMadeSets) {
    assert.ok(mediaForSet(product).photos.length > 0, product.id);
    // All nine are still demonstrations, and no reference can certify stock or price.
    assert.equal(product.stockQuantity, null);
  }
});

test('viewing a die within a set keeps the exact form and identifies other-color shape references', () => {
  const green = readyMadeSets.find(set => set.id === 'demo-2');
  const crystal = mediaForSet(green, 'd4');
  assert.ok(crystal.photos.some(item => item.asset.id === 'photo-03' && item.relation.kind === 'shape-reference'));
  assert.ok(!crystal.photos.some(item => item.asset.id === 'photo-16'));
  const pyramid = { ...green, config: setForm(green.config, 'd4', 'pyramid') };
  assert.ok(mediaForSet(pyramid, 'd4').photos.some(item => item.asset.id === 'photo-22'));
  assert.ok(!mediaForSet(pyramid, 'd4').photos.some(item => item.asset.id === 'photo-03'));
  assert.ok(diceTypes.every(type => mediaForSet(green, type).photos.length > 0 && mediaForSet(green, type).videos.length > 0));
});

test('3D representation distinguishes missing engravings and approximate legacy posters', () => {
  const draft = createSetDraft();
  const pyramid = setForm(draft, 'd4', 'pyramid');
  assert.equal(dieRepresentation('d4', draft).engraving, 'exact');
  assert.equal(dieRepresentation('d4', pyramid).engraving, 'shape-only');
  assert.equal(dieRepresentation('d4', pyramid).modelId, 'd4-3');
  assert.equal(dieRepresentation('d%', draft).modelId, 'd00');
  assert.equal(dieRepresentation('d20', { ...draft, style: {...draft.style, numeralColor: 'white' } }).posterFidelity, 'approximation');
  for (const {id: font} of numeralFonts) {
    for (const diceType of diceTypes) for (const {id: shape} of getDiceShapes(diceType)) {
      const config = { ...draft, forms: {...draft.forms, [diceType]: shape}, style: {...draft.style, numeralFont:font} };
      const view = dieRepresentation(diceType, config);
      assert.ok(existsSync(new URL('../public' + view.modelSrc, import.meta.url)), view.modelSrc);
      assert.ok(existsSync(new URL('../public' + view.poster, import.meta.url)), view.poster);
    }
  }
});

test('every catalog option has a stable visual representation and candid real-media coverage', () => {
  const options = catalogOptionsWithMedia();
  assert.equal(options.filter(row => row.facet.kind === 'dieType').length, 7);
  assert.equal(options.filter(row => row.facet.kind === 'shape').length, 8);
  assert.equal(options.filter(row => row.facet.kind === 'material').length, 1);
  assert.equal(options.filter(row => row.facet.kind === 'bodyColor').length, bodyColors.length);
  assert.equal(options.filter(row => row.facet.kind === 'numeralFont').length, numeralFonts.length);
  assert.equal(options.filter(row => row.facet.kind === 'numeralColor').length, numeralColors.length);
  assert.equal(options.filter(row => row.facet.kind === 'filler').length, fillers.length);
  const glow = options.find(row => row.facet.kind === 'filler' && row.facet.id === 'glow');
  assert.equal(glow.realMedia.length, 0);
  assert.equal(glow.preview.kind, 'illustration');
  const moss = options.find(row => row.facet.kind === 'filler' && row.facet.id === 'moss');
  assert.ok(moss.realMedia.every(link => link.evidence === 'possible'));
  const font = options.find(row => row.facet.kind === 'numeralFont' && row.facet.id === 'gothica');
  assert.equal(font.modelIds.length, 7);
  assert.deepEqual(font.realMedia.map(link => [link.asset.id, link.evidence]), [['photo-32','observed'], ['photo-33','observed']]);
  const retained = options.find(row => row.facet.kind === 'bodyColor' && row.facet.id === 'yellow');
  assert.equal(retained.orderAvailability, 'retained');
});

import { canConfigureSet, readSetDraft, previewSetPricing } from '../src/lib/setPrototype.ts';
import { catalogVariationSummary } from '../src/lib/catalogMedia.ts';

test('custom configurations reuse the same media relation without inventing a product identity', () => {
  const config = setForm(createSetDraft(), 'd4', 'pyramid');
  config.style.bodyColor = 'green';
  const media = mediaForSet(config, 'd4');
  assert.ok(media.photos.some(item => item.asset.id === 'photo-22'));
  assert.ok(media.photos.every(item => item.relation.kind !== 'verified-set'));
  const preview = dieRepresentation('d4', config);
  assert.equal(preview.engraving, 'shape-only');
  assert.ok(existsSync(new URL('../public' + preview.numeralAtlas, import.meta.url)));
});

test('variant counts use the existing option vocabularies; retained fillers are readable but not offered', () => {
  assert.deepEqual(catalogVariationSummary(), {
    orderableConfigurations: 896, allStoredConfigurations: 4992, shapeFontCombinations: 32, authoredEngravings: 28,
  });
  const config = createSetDraft();
  config.style.filler = 'glass';
  assert.deepEqual(readSetDraft(JSON.stringify(config)), config);
  assert.equal(canConfigureSet(config), false);
  assert.ok(previewSetPricing.fillerPerDie.glass > 0);
  for (const option of catalogOptionsWithMedia()) {
    if ('src' in option.preview) assert.ok(existsSync(new URL('../public' + option.preview.src, import.meta.url)), option.title);
  }
});
import { modelLinksForMedia } from '../src/lib/catalogMedia.ts';

test('photo and video observations link directly to matching authored geometry and glyphs', () => {
  const foil = modelLinksForMedia('photo-09');
  assert.deepEqual(foil.map(link => [link.die.diceType, link.font, link.modelId, link.evidence]), [['d6','avqest','d6-avqest','observed']]);
  assert.equal(modelLinksForMedia('photo-01').length, 7);
  assert.equal(modelLinksForMedia('video-04').length, 7);
  const pyramid = modelLinksForMedia('photo-16')[0];
  assert.equal(pyramid.die.shape, 'pyramid');
  assert.equal(pyramid.modelId, 'd4-3');
  assert.deepEqual(modelLinksForMedia('photo-32').map(link => [link.font,link.modelId,link.evidence]), [['gothica','d20-gothica','observed']]);
  assert.equal(modelLinksForMedia('photo-11').length, 0);
  for (const asset of sampleMedia) for (const link of modelLinksForMedia(asset.id)) {
    assert.ok(existsSync(new URL('../public' + link.numeralAtlas, import.meta.url)), asset.id);
    if (link.modelSrc) assert.ok(existsSync(new URL('../public' + link.modelSrc, import.meta.url)), asset.id);
  }
});
