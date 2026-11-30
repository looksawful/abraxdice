import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const editor = readFileSync('src/components/Configurator.tsx', 'utf8');
const viewer = readFileSync('src/components/DiceViewer.tsx', 'utf8');
const responsive = readFileSync('src/styles/responsive.css', 'utf8');

test('mobile configurator summary reuses the current config and price', () => {
 const editor=readFileSync('src/components/SetConfiguratorPrototype.tsx','utf8');
 const css=readFileSync('src/components/SetConfiguratorPrototype.module.css','utf8');
 assert.match(editor, /formatSetPrice\(priceForSet\(draft\)\)/);
 assert.match(editor, /className=\{styles.purchaseBar\}/);
 assert.match(editor, /className=\{styles.mobileDice\}/);
 assert.match(css, /position: sticky; bottom: 0/);
 assert.match(css, /safe-area-inset-bottom/);
 assert.match(css, /grid-auto-flow: column/); assert.match(css, /overflow-x: auto/);
 assert.equal((editor.match(/<PrototypeDie\b/g)||[]).length,1);
});

test('3D preview exposes loading, ready, error and a bounded loading fallback', () => {
  assert.match(viewer, /'loading' \| 'ready' \| 'error'/);
  assert.match(viewer, /setStatus\(lost \? 'error' : 'ready'\)/);
  assert.match(viewer, /setStatus\('error'\)/);
  assert.match(viewer, /window\.setTimeout\(/);
  assert.match(viewer, /window\.clearTimeout\(slowLoad\)/);
  assert.match(viewer, /aria-live="polite"/);
  assert.match(viewer, /status === 'loading' && <div className="dice-loader" role="progressbar"/);
  assert.match(viewer, /aria-valuenow=\{progress\}/);
  assert.match(viewer, /status === 'error' && <div className="canvas-fallback"/);
  assert.match(viewer, /webglcontextlost/);
  assert.match(viewer, /webglcontextrestored/);
});
