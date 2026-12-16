import test from 'node:test';
import assert from 'node:assert/strict';
import * as cart from '../src/lib/setCart.ts';
import { createSetDraft, readyMadeSets } from '../src/lib/setPrototype.ts';

test('Telegram cart draft identifies ready sets, quantities and the total without delivery', () => {
  assert.equal(typeof cart.cartOrderMessage, 'function');
  const red = readyMadeSets.find(set => set.id === 'red');
  const message = cart.cartOrderMessage([
    { id: 'ready', readySetId: red.id, config: red.config, quantity: 2 },
    { id: 'custom', config: createSetDraft(), quantity: 1 },
  ]);
  assert.match(message, /Красный \(red\).*2/);
  assert.match(message, /Свой набор.*1/);
  assert.match(message.replace(/[\s\u00a0\u202f]/g, ''), /Итогобездоставки:от4200₽/);
  assert.ok(!message.includes('localhost') && !message.includes('127.0.0.1'));
});

test('an empty cart has no order draft', () => {
  assert.equal(typeof cart.cartOrderMessage, 'function');
  assert.equal(cart.cartOrderMessage([]), '');
});
