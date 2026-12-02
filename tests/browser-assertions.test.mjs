import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluationValue, cartTotal, isNavigationRaceError } from './browser-assertions.mjs';

test('CDP JavaScript exceptions are errors, while an unfinished DOM value is undefined', () => {
  assert.throws(() => evaluationValue({ exceptionDetails: { text: 'Uncaught', exception: { description: 'TypeError: stale DOM' } } }), /TypeError: stale DOM/);
  assert.equal(evaluationValue({ result: { type: 'undefined' } }), undefined);
});

test('only a CDP navigation race is retryable', () => {
  assert.equal(isNavigationRaceError(new Error('{"code":-32000,"message":"Inspected target navigated or closed"}')), true);
  assert.equal(isNavigationRaceError(new Error('TypeError: stale DOM')), false);
});

test('cart total waits for the current cart DOM and retains exact amount assertions', async () => {
  let calls = 0;
  const until = async expression => {
    assert.match(expression, /location\.pathname/);
    assert.match(expression, /Итого/);
    let value;
    while (!value) value = ++calls === 1 ? undefined : '700';
    return value;
  };
  assert.equal(await cartTotal(until), 700);
  assert.equal(calls, 2);
  assert.equal(await cartTotal(async () => '1400'), 1400);
});
