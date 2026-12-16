import test from 'node:test';
import assert from 'node:assert/strict';
import { heroInspectionActions, heroInspectionDraft, isHeroInspectorSwipeDown } from '../src/lib/heroInspection.ts';
import { createSetDraft, readyMadeSets } from '../src/lib/setPrototype.ts';

test('hero links open a separate draft with the shown pigment and ink', () => {
  const draft = createSetDraft();
  draft.style.bodyColor = 'blue';
  draft.style.numeralColor = 'silver';
  const actions = heroInspectionActions(draft, 'd8');
  const url = new URL(actions.build, 'https://abraxdice.ru');
  assert.equal(url.pathname, '/constructor');
  assert.deepEqual(heroInspectionDraft(url.searchParams.get('heroAccent')), draft);
  assert.equal(heroInspectionDraft('unknown:unknown'), null);
  assert.equal(heroInspectionDraft(null), null);
  assert.equal(actions.readySet.id, 'blue');
});

test('ready-set links require the physical shape and actual set contents', () => {
  const draft = createSetDraft();
  const redWhite = readyMadeSets.find(set => set.id === 'red-white');
  assert.equal(heroInspectionActions(draft, 'd%', [redWhite]).readySet, undefined);
  const red = readyMadeSets.find(set => set.id === 'red');
  assert.equal(heroInspectionActions(draft, 'd8', [{ ...red, stockQuantity: 0 }]).readySet, undefined);
  const wrongForm = { ...red, config: { ...red.config, forms: { ...red.config.forms, d8: 'unmatched' } } };
  assert.equal(heroInspectionActions(draft, 'd8', [wrongForm]).readySet, undefined);
});

test('only a deliberate downward pull dismisses the hero inspector', () => {
  assert.equal(isHeroInspectorSwipeDown(12, 72), true);
  assert.equal(isHeroInspectorSwipeDown(-8, -110), false);
  assert.equal(isHeroInspectorSwipeDown(-95, 31), false);
  assert.equal(isHeroInspectorSwipeDown(8, 40), false);
});
