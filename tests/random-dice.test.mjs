import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { diceShapes, shellColors, fontStyles, initialConfig, configFromParams,
  randomDiceConfig, randomHeroDiceConfig, diceQuery, readSavedDice } from '../src/lib/catalog.ts';

test('the random configurator entry covers all valid combinations without coupling parameters', () => {
  const combinations = new Set();
  for (let shape = 0; shape < diceShapes.length; shape++) {
    for (let shell = 0; shell < shellColors.length; shell++) {
      for (let font = 0; font < fontStyles.length; font++) {
        const draws = [(shape + 0.5) / diceShapes.length,
          (shell + 0.5) / shellColors.length,
          (font + 0.5) / fontStyles.length];
        const config = randomDiceConfig(() => draws.shift());
        assert.deepEqual(config, { shape: diceShapes[shape], shell: shellColors[shell].value, font: fontStyles[font] });
        combinations.add(JSON.stringify(config));
      }
    }
  }
  assert.equal(combinations.size, diceShapes.length * shellColors.length * fontStyles.length);
});

test('Hero draws only D12 and D20, both available in every color', () => {
  for (const [shapeDraw, shape] of [[0.1, 'd12'], [0.9, 'd20']]) {
    shellColors.forEach(({ value }, index) => {
      const draws = [shapeDraw, (index + 0.5) / shellColors.length, 0.5];
      assert.deepEqual(randomHeroDiceConfig(() => draws.shift()), {
        shape, shell: value, font: fontStyles[Math.floor(fontStyles.length / 2)],
      });
    });
  }
});

test('random dice is shareable in URL; direct entry without saved dice stays on default', () => {
  const generated = { shape: 'd%', shell: '#215BA8', font: 'simply-serif' };
  const query = diceQuery(generated);
  assert.deepEqual(configFromParams(new URLSearchParams(query)), generated);
  assert.equal(readSavedDice(null), null);
  assert.deepEqual(configFromParams(new URLSearchParams()), initialConfig);
});

test('saved dice restores only complete valid query strings', () => {
  const generated = { shape: 'd8', shell: '#196641', font: 'simply-mono' };
  assert.deepEqual(readSavedDice(diceQuery(generated)), generated);
  assert.equal(readSavedDice('shape=d20'), null);
  assert.equal(readSavedDice('shape=d20&shell=not-a-color&font=mono'), null);
  assert.equal(readSavedDice('preset=demo-5'), null);
});

test('Hero opens the saved full-set constructor through the existing route', () => {
 const hero=readFileSync('src/components/Storefront.tsx','utf8');
 const shell=readFileSync('src/components/SiteShell.tsx','utf8');
 const editor=readFileSync('src/components/SetConfiguratorPrototype.tsx','utf8');
 assert.match(hero, /Собрать свой набор/); assert.match(hero, /<Link href="\/configure"/);
 assert.doesNotMatch(hero, /randomDiceConfig/);
 assert.match(shell, /href: '\/configure', label: 'Собери сам'/);
 assert.match(editor, /readSetDraft\(/); assert.match(editor, /localStorage.setItem\(/);
});
