import test from 'node:test';
import assert from 'node:assert/strict';
import { deliveryMethods, deliveryCopy } from '../src/content/delivery.ts';
import { cartCopy, productCopy } from '../src/content/shop.ts';

test('delivery copy derives from the two confirmed methods, without a promised transit time', () => {
  assert.deepEqual(Object.keys(deliveryMethods), ['pickup', 'courier']);
  assert.equal(deliveryMethods.pickup.city, 'Москва');
  assert.equal(deliveryMethods.pickup.metro, 'Ломоносовский проспект');
  assert.equal(deliveryMethods.pickup.exit, 4);
  assert.equal(deliveryMethods.courier.name, 'Яндекс Доставка');
  assert.match(deliveryCopy.pickupText, /Ломоносовский проспект.*выход № 4.*Яндекс Доставка/);
  assert.equal(cartCopy.arrival, deliveryCopy.checkoutNote);
  assert.equal(cartCopy.deliverySeparate, deliveryCopy.costNote);
  assert.equal(productCopy.arrival, deliveryCopy.timingNote);
  assert.match(deliveryCopy.checkoutNote, /Самовывоз.*Яндекс Доставка/);
});