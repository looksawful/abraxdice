import test from 'node:test';
import assert from 'node:assert/strict';
import { configFromParams, diceQuery, randomDiceConfig, readSavedDice, presets } from '../src/lib/catalog.ts';
import { addCartItem, changeQuantity, readCart } from '../src/lib/orders.ts';
import { priceForCartItem, priceForConfig, priceForPreset } from '../src/lib/pricing.ts';
import { readBrandStorage } from '../src/lib/browserStorage.ts';

// Existing single-die demo only. Replace with set contracts when the product rules are approved.
const custom = { shape: 'd6', shell: '#196641', font: 'avqest' };
const origin = { kind: 'preorder_custom' };

test('a configured product can be shared and restored without losing choices', () => {
  assert.deepEqual(configFromParams(new URLSearchParams(diceQuery(custom))), custom);
  assert.deepEqual(readSavedDice(diceQuery(custom)), custom);
  assert.equal(readSavedDice('shape=d6&shell=invalid&font=avqest'), null);
});

test('a random configuration differs in color and is a valid selectable product', () => {
  const config = randomDiceConfig(() => 0.4, custom.shell);
  assert.notEqual(config.shell, custom.shell);
  assert.deepEqual(readSavedDice(diceQuery(config)), config);
});

test('cart merges identical selections but preserves distinct configurations and origins', () => {
  const preset = presets[0];
  let cart = addCartItem([], { config: preset.config, origin: { kind: 'preorder_preset', presetId: preset.id } });
  cart = addCartItem(cart, { config: preset.config, origin });
  cart = addCartItem(cart, { config: custom, origin });
  cart = addCartItem(cart, { config: custom, origin });
  assert.equal(cart.length, 3);
  assert.deepEqual(cart.map(line => line.quantity), [1, 1, 2]);
  assert.deepEqual(cart[2].config, custom);
});

test('quantity is bounded and removing the last unit removes only that line', () => {
  const cart = addCartItem(addCartItem([], { config: custom, origin }), { config: presets[0].config, origin });
  const [line, other] = cart;
  assert.equal(changeQuantity(cart, line.id, 1)[0].quantity, 2);
  const full = changeQuantity(cart, line.id, 200);
  assert.equal(full[0].quantity, 99);
  assert.equal(addCartItem(full, { config: custom, origin })[0].quantity, 99);
  assert.deepEqual(changeQuantity(cart, line.id, -1), [other]);
  assert.deepEqual(changeQuantity(cart, line.id, 0.5), cart);
});

test('unconfirmed inventory cannot be added, and repeated adds respect available quantity', () => {
  const input = { config: custom, origin: { kind: 'in_stock', presetId: 'inventory-example' } };
  assert.throws(() => addCartItem([], input));
  assert.throws(() => addCartItem([], { ...input, available: 0 }));
  const one = addCartItem([], { ...input, available: 1 });
  assert.throws(() => addCartItem(one, { ...input, available: 1 }));
});

test('cart restores selections and rejects corrupt saved records', () => {
  const cart = addCartItem([], { config: custom, origin });
  assert.deepEqual(readCart(JSON.stringify(cart)), cart);
  assert.deepEqual(readCart('broken JSON'), []);
  assert.deepEqual(readCart(JSON.stringify([cart[0], { ...cart[0], id: 'bad', quantity: -1 }, { ...cart[0], id: 'bad2', config: { ...custom, shape: 'bad' } }])), cart);
});

test('legacy browser data is migrated without overwriting a newer choice', t => {
  const data = new Map([['rollform:last-config:v1', diceQuery(custom)], ['rollform:theme', 'light'], ['abraxdice:theme', 'dark']]);
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
    getItem: key => data.get(key) ?? null,
    setItem: (key, value) => data.set(key, value),
    removeItem: key => data.delete(key),
  } });
  t.after(() => previous ? Object.defineProperty(globalThis, 'localStorage', previous) : delete globalThis.localStorage);
  assert.equal(readBrandStorage('abraxdice:last-config:v1'), diceQuery(custom));
  assert.equal(data.get('abraxdice:last-config:v1'), diceQuery(custom));
  assert.equal(data.has('rollform:last-config:v1'), false);
  assert.equal(readBrandStorage('abraxdice:theme'), 'dark');
});

test('demo prices agree across product selection and cart lines', () => {
  const preset = presets.find(item => item.id === 'demo-2');
  // Fixed examples of current DEMO prices, not approved selling prices.
  assert.equal(priceForPreset('demo-2'), 1290);
  assert.equal(priceForConfig(custom), 1170);
  let cart = addCartItem([], { config: preset.config, origin: { kind: 'preorder_preset', presetId: preset.id } });
  cart = addCartItem(cart, { config: custom, origin });
  assert.equal(priceForCartItem(cart[0]), 1290);
  assert.equal(priceForCartItem(cart[1]), 1170);
});
