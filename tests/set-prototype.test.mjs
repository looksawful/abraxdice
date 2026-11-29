import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { Mesh, PerspectiveCamera, Vector3 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { fitSetCamera, frameSetModel } from '../src/lib/setPreview.ts';
import { initialSetSlots, swapSetDie, createSetDraft, readSetDraft, setSetColor, getSetModel } from '../src/lib/setPrototype.ts';

test('the draft has one color for the entire set, independent of the inspected die', () => {
  const set = setSetColor(createSetDraft(), 'purple');
  const restored = readSetDraft(JSON.stringify(set));
  assert.equal(restored.color, 'purple');
  assert.equal('colors' in restored, false);
  assert.equal(setSetColor(restored, 'amber').color, 'amber');
});

test('the previous individual-color draft migrates to its D20 color for the whole set', () => {
  const previous = { ...createSetDraft(), color: undefined, colors: { d20: 'blue', d8: 'amber' } };
  assert.equal(readSetDraft(JSON.stringify(previous)).color, 'blue');
});

test('shape inspection and font choices retain the selected D4 geometry', () => {
  for (const font of ['nova-flat', 'avqest', 'renata-cat', 'gothica']) {
    assert.equal(getSetModel('d4', { ...createSetDraft(), d4Variant: 1, font }), 'd4-3');
    assert.equal(getSetModel('d6', { ...createSetDraft(), font }), font === 'nova-flat' ? 'd6-1' : `d6-${font}`);
  }
});

test('a malformed saved set does not restore unsupported choices', () => {
  assert.equal(readSetDraft('{"colors":{"d20":"not-a-color"}}'), null);
  assert.equal(readSetDraft('not-json'), null);
});

test('the chosen D4 shape and font remain independent in the saved set', () => {
  const saved = { ...createSetDraft(), d4Variant: 1, font: 'avqest' };
  const restored = readSetDraft(JSON.stringify(saved));
  assert.equal(restored.d4Variant, 1);
  assert.equal(restored.font, 'avqest');
});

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

test('each available font model loads with separate engraving', async () => {
  const loader = new GLTFLoader();
  for (const font of ['avqest', 'renata-cat', 'gothica']) {
    for (const shape of ['d4', 'd6', 'd8', 'd10', 'd12', 'd20', 'd00']) {
      if (font === 'renata-cat' && shape === 'd4') continue;
      const name = `${shape}-${font}`;
      const bytes = readFileSync(`public/models/set-prototype/${name}.glb`);
      const gltf = await loader.parseAsync(Uint8Array.from(bytes).buffer, '');
      const materials = [];
      gltf.scene.traverse(node => { if (node.isMesh) materials.push(node.material.name); });
      assert.ok(materials.some(material => material.startsWith('Body')), `${name}: no body`);
      assert.ok(materials.some(material => material.startsWith('Engraving')), `${name}: no engraving`);
    }
  }
});

test('each selectable die has a thumbnail for every set color and numeral color', () => {
  const models = ['d4-1', 'd4-3', 'd6-1', 'd8', 'd10', 'd12', 'd20', 'd00'];
  for (const font of ['avqest', 'renata-cat', 'gothica']) {
    for (const shape of ['d4', 'd6', 'd8', 'd10', 'd12', 'd20', 'd00']) {
      if (font !== 'renata-cat' || shape !== 'd4') models.push(`${shape}-${font}`);
    }
  }
  for (const model of models) for (const color of ['black', 'green', 'red', 'blue', 'purple', 'amber']) {
    for (const ink of ['', '-silver']) {
      const path = `public/models/set-prototype/${model}-${color}${ink}.webp`;
      assert.equal(readFileSync(path).toString('ascii', 8, 12), 'WEBP', path);
    }
  }
});

test('every supplied GLB fits safely at maximum zoom, including narrow frames and rotated views', async () => {
  const loader = new GLTFLoader();
  const point = new Vector3();
  for (const file of readdirSync('public/models/set-prototype').filter(name => name.endsWith('.glb'))) {
    const bytes = readFileSync(`public/models/set-prototype/${file}`);
    const gltf = await loader.parseAsync(Uint8Array.from(bytes).buffer, '');
    const framed = frameSetModel(gltf.scene);
    for (const aspect of [0.5, 1, 2]) {
      const camera = new PerspectiveCamera(32, aspect, 0.1, 100);
      camera.position.z = fitSetCamera(aspect).minDistance;
      camera.lookAt(0, 0, 0); camera.updateMatrixWorld(true);
      for (let turn = 0; turn < 6; turn++) {
        framed.rotation.set(turn * 0.47, turn * 1.1, turn * 0.31);
        framed.updateMatrixWorld(true);
        let edge = 0;
        framed.traverse(node => {
          if (!(node instanceof Mesh)) return;
          const vertices = node.geometry.getAttribute('position');
          for (let index = 0; index < vertices.count; index++) {
            point.fromBufferAttribute(vertices, index).applyMatrix4(node.matrixWorld).project(camera);
            edge = Math.max(edge, Math.abs(point.x), Math.abs(point.y));
          }
        });
        assert.ok(edge <= 0.881, `${file}: clipped at aspect ${aspect}, rotation ${turn}: ${edge}`);
      }
    }
  }
});
