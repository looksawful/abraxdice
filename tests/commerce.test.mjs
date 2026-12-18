import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { DoubleSide, Mesh, MeshBasicMaterial, Raycaster, PerspectiveCamera, Vector3 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { diceTypes, fontStyles } from '../src/lib/catalog.ts';
import { createSetDraft, readSetDraft, getDiceShapes, priceForSet, sameSet, previewSetPricing, findReadySet, initialSetSlots, readSetAccent, setBodyColor, getSetModel, setThumbnail, bodyColors, numeralColors, numeralFonts, setForm } from '../src/lib/setPrototype.ts';
import { addSetItem, editSetItem, readSetCart, setCartTotal } from '../src/lib/setCart.ts';
import { fitSetCamera, frameSetModel } from '../src/lib/setPreview.ts';
import { readBrandStorage } from '../src/lib/browserStorage.ts';

test('a new set is red, complete, and old D4 drafts migrate without importing single-die carts', () => {
  const draft = createSetDraft();
  assert.equal(draft.style.bodyColor, 'red');
  assert.equal(draft.forms.d4, 'crystal');
  assert.equal(Object.keys(draft.forms).length, 7);
  const { schemaVersion, forms, ...old } = draft;
  assert.equal(readSetDraft(JSON.stringify({ ...old, d4Variant: 1 })).forms.d4, 'pyramid');
  assert.equal(readSetDraft(JSON.stringify({ ...draft, forms: { ...forms, d6: 'stela' } })), null);
  assert.deepEqual(readSetCart(JSON.stringify([{ id: 'old', config: { shape: 'd20', shell: '#000000', font: 'nova-flat' }, quantity: 1 }])), []);
  assert.ok(diceTypes.every(diceType => getDiceShapes(diceType).length > 0));
});

test('custom estimate uses the base price unless explicit rates are provided', () => {
  const draft = createSetDraft();
  assert.equal(priceForSet({ ...draft, style: { ...draft.style, bodyColor: 'blue', numeralFont: 'gothica', numeralColor: 'silver' }, forms: { ...draft.forms, d4: 'pyramid' } }), priceForSet(draft));
  assert.equal(priceForSet({ ...draft, style: { ...draft.style, filler: 'foil' } }, { ...previewSetPricing, fillerPerDie: { ...previewSetPricing.fillerPerDie, foil: 10000 } }), 210000);
  assert.equal(priceForSet({ ...draft, style: { ...draft.style, filler: 'foil' } }, { ...previewSetPricing, fillerPerDie: { ...previewSetPricing.fillerPerDie, foil: 2500 } }), 157500);
  const cart = addSetItem([], draft, 'one');
  assert.equal(setCartTotal(cart, { ...previewSetPricing, base: 90000 }), 90000);
});

test('ordinary additions merge; editing preserves independent rows even when configurations coincide', () => {
  const red = createSetDraft(), blue = setBodyColor(red, 'blue');
  let cart = addSetItem([], red, 'red');
  cart = addSetItem(cart, red, 'ignored');
  assert.equal(cart.length, 1); assert.equal(cart[0].quantity, 2);
  cart = addSetItem(cart, blue, 'blue');
  const edited = editSetItem(cart, 'blue', red);
  assert.equal(edited.length, 2);
  assert.equal(edited[0].quantity, 2);
  assert.equal(edited[1].id, 'blue');
  assert.ok(sameSet(edited[0].config, edited[1].config));
  assert.equal(cart[1].config.style.bodyColor, 'blue');
  red.forms.d4 = 'pyramid';
  assert.equal(cart[0].config.forms.d4, 'crystal');
});

test('cart parsing rejects duplicate identities and malformed quantities, and round trips seven-die sets', () => {
  const cart = addSetItem([], createSetDraft(), 'one');
  assert.deepEqual(readSetCart(JSON.stringify(cart)), cart);
  assert.equal(readSetCart(JSON.stringify([...cart, ...cart])).length, 1);
  const missing = { ...cart[0], readySetId: 'unknown' };
  assert.deepEqual(readSetCart(JSON.stringify([missing, ...cart])), cart);
  assert.deepEqual(readSetCart(JSON.stringify([{ ...cart[0], quantity: 1.5 }])), []);
});

test('only an exact complete configuration with positive stock is a ready set', () => {
 const config=createSetDraft();
 const products=[{ id:'ready',title:'Набор',config,stockQuantity:1 }];
 assert.equal(findReadySet(config, products)?.id, 'ready');
 assert.equal(findReadySet({ ...config, style: { ...config.style, numeralColor:'silver' } }, products), undefined);
 assert.equal(findReadySet(config, [{ ...products[0], stockQuantity: null }]), undefined);
 assert.equal(findReadySet(config, [{ ...products[0], stockQuantity: 0 }]), undefined);
});

test('the draft has one color for the entire set, independent of the inspected die', () => {
  const set = setBodyColor(createSetDraft(), 'purple');
  const restored = readSetDraft(JSON.stringify(set));
  assert.equal(restored.style.bodyColor, 'purple');
  assert.equal('colors' in restored, false);
  assert.equal(setBodyColor(restored, 'amber').style.bodyColor, 'amber');
});

test('the previous individual-color draft migrates to its D20 color for the whole set', () => {
  const previous = { font: 'nova-flat', ink: 'gold', filler: 'none', d4Variant: 0, colors: { d20: 'blue', d8: 'amber' } };
  assert.equal(readSetDraft(JSON.stringify(previous)).style.bodyColor, 'blue');
});

test('a saved theme restores the numeral ink and accepts legacy color-only selections', () => {
  const initial = createSetDraft();
  const draft = { ...initial, style: { ...initial.style, bodyColor: 'blue', numeralColor: 'silver' } };
  assert.deepEqual(readSetAccent('blue:gold', draft), { bodyColor: 'blue', numeralColor: 'gold' });
  assert.deepEqual(readSetAccent('blue', draft), { bodyColor: 'blue', numeralColor: 'silver' });
  assert.deepEqual(readSetAccent('green', draft), { bodyColor: 'green', numeralColor: 'gold' });
  assert.equal(readSetAccent('unknown:silver'), null);
});

test('shape inspection and font choices retain the selected D4 geometry', () => {
  for (const font of ['nova-flat', 'avqest', 'renata-cat', 'gothica']) {
    assert.equal(getSetModel('d4', { ...createSetDraft(), forms: { ...createSetDraft().forms, d4: 'pyramid' }, style: { ...createSetDraft().style, numeralFont: font } }), 'd4-3');
    assert.equal(getSetModel('d6', { ...createSetDraft(), style: { ...createSetDraft().style, numeralFont: font } }), font === 'nova-flat' ? 'd6-1' : `d6-${font}`);
  }
});

test('a malformed saved set does not restore unsupported choices', () => {
  assert.equal(readSetDraft('{"colors":{"d20":"not-a-color"}}'), null);
  assert.equal(readSetDraft('not-json'), null);
});

test('the chosen D4 shape and font remain independent in the saved set', () => {
  const saved = { ...createSetDraft(), forms: { ...createSetDraft().forms, d4: 'pyramid' }, style: { ...createSetDraft().style, numeralFont: 'avqest' } };
  const restored = readSetDraft(JSON.stringify(saved));
  assert.equal(restored.forms.d4, 'pyramid');
  assert.equal(restored.style.numeralFont, 'avqest');
});

test('the six peripheral slots are fixed and exclude the central D20', () => {
  assert.deepEqual(initialSetSlots, ['d4', 'd6', 'd8', 'd10', 'd12', 'd%']);
  assert.equal(new Set(['d20', ...initialSetSlots]).size, 7);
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

const counts = { d4: 4, d6: 6, d8: 8, d10: 10, d12: 12, d20: 20, 'd%': 10 };

test('the seven cast GLBs have unique markings placed over the actual facets', async () => {
  const loader = new GLTFLoader();
  for (const shape of diceTypes) {
    const bytes = readFileSync(`public/models/cast/${shape === 'd%' ? 'd00' : shape}.glb`);
    assert.equal(bytes.toString('ascii', 0, 4), 'glTF', shape);
    const { scene } = await loader.parseAsync(Uint8Array.from(bytes).buffer, '');
    const { markings } = scene.children[0].userData;
    assert.equal(markings.length, counts[shape], shape);
    assert.equal(new Set(markings.map(face => face.label)).size, counts[shape], shape);
    const expected = Array.from({ length: counts[shape] }, (_, i) =>
      shape === 'd%' ? String(i * 10).padStart(2, '0') : String(i + (shape === 'd10' ? 0 : 1)));
    assert.deepEqual(markings.map(face => face.label).sort(), expected.sort(), shape);
    const geometry = scene.getObjectByProperty('isMesh', true).geometry;
    const mesh = new Mesh(geometry, new MeshBasicMaterial({ side: DoubleSide }));
    for (const face of markings) {
      const normal = new Vector3(...face.normal);
      const center = new Vector3(...face.center);
      const up = new Vector3(...face.up);
      assert.ok(Math.abs(normal.length() - 1) < 1e-6, shape);
      assert.ok(Math.abs(normal.dot(up)) < 1e-6, shape);
      assert.ok(face.size > 0, shape);
      const hits = new Raycaster(center, normal.clone().negate(), 0, 0.025).intersectObject(mesh);
      assert.ok(hits.length, shape + ': marking is off the facet');
      assert.ok(hits[0].face.normal.dot(normal) > 0.99, shape + ': facet must be planar');
    }
    if (shape === 'd6') {
      for (let i = 0; i < markings.length; i += 2) {
        assert.equal(Number(markings[i].label) + Number(markings[i + 1].label), 7);
      }
    }
    geometry.dispose();
    mesh.material.dispose();
  }
});

test('each selectable font has a numeral atlas and matching specimen', () => {
  for (const font of fontStyles) {
    for (const suffix of ['', '-sample']) {
      const bytes = readFileSync(`public/numerals/${font}${suffix}.webp`);
      assert.equal(bytes.toString('ascii', 8, 12), 'WEBP', font);
    }
  }
});

test('legacy browser data is migrated without overwriting a newer choice', t => {
  const data = new Map([['rollform:last-config:v1', 'saved-config'], ['rollform:theme', 'light'], ['abraxdice:theme', 'dark']]);
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
    getItem: key => data.get(key) ?? null,
    setItem: (key, value) => data.set(key, value),
    removeItem: key => data.delete(key),
  } });
  t.after(() => previous ? Object.defineProperty(globalThis, 'localStorage', previous) : delete globalThis.localStorage);
  assert.equal(readBrandStorage('abraxdice:last-config:v1'), 'saved-config');
  assert.equal(data.get('abraxdice:last-config:v1'), 'saved-config');
  assert.equal(data.has('rollform:last-config:v1'), false);
  assert.equal(readBrandStorage('abraxdice:theme'), 'dark');
});

test('every selectable combination resolves to existing model and preview assets', () => {
  for (const die of diceTypes) for (const form of getDiceShapes(die)) for (const font of numeralFonts) {
    const draft = setForm({ ...createSetDraft(), style: { ...createSetDraft().style, numeralFont: font.id } }, die, form.id);
    assert.equal(readFileSync(`public/models/set-prototype/${getSetModel(die, draft)}.glb`).subarray(0, 4).toString(), 'glTF');
    for (const color of bodyColors) for (const ink of numeralColors) {
      const image = setThumbnail(die, { ...draft, style: { ...draft.style, bodyColor: color.id, numeralColor: ink.id } });
      assert.equal(readFileSync('public' + image).toString('ascii', 8, 12), 'WEBP', image);
    }
  }
});

test('quantity caps at 99; malformed persisted rows do not pollute valid rows', () => {
  const draft = createSetDraft();
  let cart = addSetItem([], draft, 'one');
  for (let i = 0; i < 105; i++) cart = addSetItem(cart, draft, 'unused');
  assert.equal(cart[0].quantity, 99);
  assert.equal(setCartTotal(cart), 99 * 140000);
  assert.deepEqual(readSetCart('broken JSON'), []);
  assert.deepEqual(readSetCart(JSON.stringify([...cart, {...cart[0], id:'bad', quantity:100}, {...cart[0], id:'bad2', config:{...draft, forms:{d4:'stela'}}}])), cart);
});

test('all nine local product photographs are valid WebP files', () => {
  for (let i = 1; i <= 9; i++) {
    const bytes = readFileSync(`public/photos/dice-${String(i).padStart(2,'0')}.webp`);
    assert.ok(bytes.length > 1024);
    assert.equal(bytes.toString('ascii',8,12),'WEBP');
  }
});


test('a ready-set purchase keeps its identity and price instead of merging with a custom set', async () => {
  const { addSetItem, cartReadySet, setCartTotal, readSetCart } = await import('../src/lib/setCart.ts');
  const { readyMadeSets } = await import('../src/lib/setPrototype.ts');
  const six = readyMadeSets.find(set => set.id === 'red-white');
  assert.ok(six);
  let items = addSetItem([], six.config, 'custom');
  items = addSetItem(items, six.config, 'ready', six.id);
  items = addSetItem(items, six.config, 'duplicate-ready', six.id);
  const restored = readSetCart(JSON.stringify(items));
  assert.equal(restored.length, 2);
  assert.equal(restored[1].quantity, 2);
  assert.equal(cartReadySet(restored[1]).dice.length, 6);
  assert.equal(setCartTotal(restored), 380000);
});
