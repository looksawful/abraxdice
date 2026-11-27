import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { initialSetSlots, swapSetDie } from '../src/lib/setPrototype.ts';

test('the selected die swaps with its fixed slot without losing any of the set', () => {
  let current = { active: 'd20', slots: initialSetSlots };
  for (const index of [0, 2, 0, 5, 3, 1, 4]) {
    const previous = current;
    current = swapSetDie(previous.active, previous.slots, index);
    assert.equal(current.active, previous.slots[index]);
    assert.equal(current.slots[index], previous.active);
    assert.equal(new Set([current.active, ...current.slots]).size, 7);
    for (let i = 0; i < 6; i++) if (i !== index) assert.equal(current.slots[i], previous.slots[i]);
  }
});

test('all prototype models load and have shell and engraved materials', async () => {
  const loader = new GLTFLoader();
  for (const name of ['d4-1', 'd4-2', 'd4-3', 'd6-1', 'd6-2', 'd8', 'd10', 'd12', 'd20', 'd00']) {
    const bytes = readFileSync(`public/models/set-prototype/${name}.glb`);
    const gltf = await loader.parseAsync(Uint8Array.from(bytes).buffer, '');
    const materials = [];
    gltf.scene.traverse(node => { if (node.isMesh) materials.push(node.material.name); });
    assert.ok(materials.some(material => material.startsWith('Body')), `${name}: no body`);
    assert.ok(materials.some(material => material.startsWith('Engraving')), `${name}: no engraving`);
    for (const color of ['black', 'green', 'red', 'blue']) {
      const thumbnail = readFileSync(`public/models/set-prototype/${name}-${color}.webp`);
      assert.equal(thumbnail.toString('ascii', 8, 12), 'WEBP', `${name}: missing ${color} preview`);
    }
  }
});
