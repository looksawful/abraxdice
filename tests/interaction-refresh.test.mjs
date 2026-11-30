import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { randomDiceConfig, shellColors } from '../src/lib/catalog.ts';

const read = path => readFileSync(path, 'utf8');

test('set constructor keeps D20 fixed and derives shape variants from the catalog', () => {
 const configurator=read('src/components/SetConfiguratorPrototype.tsx');
 assert.doesNotMatch(configurator, /randomDiceConfig|swapSetDie|setActive/);
 assert.match(configurator, /getSetModel\('d20', draft\)/);
 assert.match(configurator, /setDieForms\[die\]/);
 assert.match(configurator, /setForm\(current, die,/);
});

test('all actual 3D previews support click-to-stop and orbit rotation/limited wheel zoom', () => {
  const viewer = read('src/components/DiceViewer.tsx');
  assert.match(viewer, /OrbitControls/);
  assert.match(viewer, /controls\.enablePan = false/);
  assert.match(viewer, /controls\.minDistance/);
  assert.match(viewer, /controls\.maxDistance/);
  assert.match(viewer, /timeline\?\.kill\(\)/);
  assert.match(viewer, /3D-превью/);
  assert.match(read('src/components/ProductDetail.tsx'), /<PrototypeDie model=/);
});

test('nine catalog cards use three equal fluid desktop tracks and two on narrow screens', () => {
  const css = read('src/styles/pages.css');
  assert.match(css, /\.product-grid\s*\{[^}]*grid-template-columns:\s*repeat\(3,\s*minmax\(0,\s*1fr\)\)/);
  assert.match(css, /\.product-grid\s*\{\s*grid-template-columns:\s*repeat\(2,\s*minmax\(0,\s*1fr\)\)/);
});

test('add-to-cart cards have a plus, a live quantity, and reduced-motion-safe interaction states', () => {
  const card = read('src/components/ProductCard.tsx');
  const css = read('src/styles/pages.css') + read('src/styles/components.css');
  assert.match(card, /<Plus className="icon"/);
  assert.match(card, /sameSet\(item.config, product.config\)/);
  assert.match(card, /key=\{quantity\}/);
  assert.match(css, /@keyframes add-count-pop/);
  assert.match(css, /prefers-reduced-motion: reduce/);
  assert.match(css, /:active/);
});

test('Pages deployment retains recent hashed JS and CSS while HTML remains cached', () => {
  const workflow = read('.github/workflows/publish.yml');
  assert.match(workflow, /actions\/cache\/restore@v4/);
  assert.match(workflow, /actions\/cache\/save@v4/);
  assert.ok(workflow.includes('cp -a out/_next/static/. .pages-chunks/'));
  assert.ok(workflow.includes('cp -a .pages-chunks/. out/_next/static/'));
  assert.ok(workflow.includes('find .pages-chunks -type f -mmin +120 -delete'));
  assert.ok(workflow.indexOf('npm run build') < workflow.indexOf('actions/cache/restore@v4'));
  assert.ok(workflow.indexOf('actions/cache/save@v4') < workflow.indexOf('actions/upload-pages-artifact@v4'));
});
