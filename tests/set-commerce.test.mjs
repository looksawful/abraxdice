import test from 'node:test';
import assert from 'node:assert/strict';
import { createSetDraft, readSetDraft, setDieForms, priceForSet, sameSet, previewSetPricing, findReadySet } from '../src/lib/setPrototype.ts';
import { addSetItem, editSetItem, readSetCart, setCartTotal } from '../src/lib/setCart.ts';

test('a new set is red, complete, and old D4 drafts migrate without importing single-die carts', () => {
  const draft = createSetDraft();
  assert.equal(draft.color, 'red');
  assert.equal(draft.forms.d4, 'stela');
  assert.equal(Object.keys(draft.forms).length, 7);
  const { forms, ...old } = draft;
  assert.equal(readSetDraft(JSON.stringify({ ...old, d4Variant: 1 })).forms.d4, 'crystal');
  assert.equal(readSetDraft(JSON.stringify({ ...draft, forms: { ...forms, d6: 'stela' } })), null);
  assert.deepEqual(readSetCart(JSON.stringify([{ id: 'old', config: { shape: 'd20', shell: '#000000', font: 'nova-flat' }, quantity: 1 }])), []);
  assert.ok(Object.values(setDieForms).every(forms => forms.length > 0));
});

test('only filler affects the current price, and current pricing is used without saved quote values', () => {
  const draft = createSetDraft();
  assert.equal(priceForSet({ ...draft, color: 'blue', font: 'gothica', ink: 'silver', forms: { ...draft.forms, d4: 'crystal' } }), priceForSet(draft));
  assert.equal(priceForSet({ ...draft, filler: 'foil' }, { ...previewSetPricing, fillerPerDie: { ...previewSetPricing.fillerPerDie, foil: 10000 } }), 140000);
  assert.equal(priceForSet({ ...draft, filler: 'foil' }, { ...previewSetPricing, fillerPerDie: { ...previewSetPricing.fillerPerDie, foil: 2500 } }), 87500);
  const cart = addSetItem([], draft, 'one');
  assert.equal(setCartTotal(cart, { ...previewSetPricing, base: 90000 }), 90000);
});

test('ordinary additions merge; editing preserves independent rows even when configurations coincide', () => {
  const red = createSetDraft(), blue = { ...red, color: 'blue' };
  let cart = addSetItem([], red, 'red');
  cart = addSetItem(cart, red, 'ignored');
  assert.equal(cart.length, 1); assert.equal(cart[0].quantity, 2);
  cart = addSetItem(cart, blue, 'blue');
  const edited = editSetItem(cart, 'blue', red);
  assert.equal(edited.length, 2);
  assert.equal(edited[0].quantity, 2);
  assert.equal(edited[1].id, 'blue');
  assert.ok(sameSet(edited[0].config, edited[1].config));
  assert.equal(cart[1].config.color, 'blue');
  red.forms.d4 = 'crystal';
  assert.equal(cart[0].config.forms.d4, 'stela');
});

test('cart parsing rejects duplicate identities and malformed quantities, and round trips seven-die sets', () => {
  const cart = addSetItem([], createSetDraft(), 'one');
  assert.deepEqual(readSetCart(JSON.stringify(cart)), cart);
  assert.equal(readSetCart(JSON.stringify([...cart, ...cart])).length, 1);
  assert.deepEqual(readSetCart(JSON.stringify([{ ...cart[0], quantity: 1.5 }])), []);
});

test('only an exact complete configuration with positive stock is a ready set', () => {
 const config=createSetDraft();
 const products=[{ id:'ready',title:'Набор',config,available:1 }];
 assert.equal(findReadySet(config, products)?.id, 'ready');
 assert.equal(findReadySet({ ...config, ink:'silver' }, products), undefined);
 assert.equal(findReadySet(config, [{ ...products[0], available: null }]), undefined);
 assert.equal(findReadySet(config, [{ ...products[0], available: 0 }]), undefined);
});
