import test from 'node:test';
import assert from 'node:assert/strict';
import { runInNewContext } from 'node:vm';
import { evaluationValue, cartTotal, isNavigationRaceError, waitForValue } from './browser-assertions.mjs';

test('CDP JavaScript exceptions are errors, while an unfinished DOM value is undefined', () => {
  assert.throws(() => evaluationValue({ exceptionDetails: { text: 'Uncaught', exception: { description: 'TypeError: stale DOM' } } }), /TypeError: stale DOM/);
  assert.equal(evaluationValue({ result: { type: 'undefined' } }), undefined);
});

test('only a CDP navigation race is retryable', () => {
  assert.equal(isNavigationRaceError(new Error('{"code":-32000,"message":"Inspected target navigated or closed"}')), true);
  assert.equal(isNavigationRaceError(new Error('TypeError: stale DOM')), false);
});

function domSequence(frames) {
  let calls = 0;
  const evaluate = async expression => {
    const frame = frames[calls++];
    assert.ok(frame, 'Evaluated more documents than expected');
    if (frame instanceof Error) throw frame;
    const total = frame.amount === undefined ? null : { textContent: frame.amount };
    const decoy = { textContent: '99 ₽' };
    const document = {
      querySelector: selector => selector === 'main .cart-page .cart-summary .cart-total' ? total : decoy,
      querySelectorAll: selector => selector === 'h2' && total ? [{textContent:'Итого', nextElementSibling:total}] : [],
    };
    return runInNewContext(expression, { document, location: { pathname: frame.path } });
  };
  return { evaluate, calls: () => calls };
}
const noDelay = { attempts: 4, pause: async () => {} };

test('cart total ignores the old document, waits through missing markup and reads the actual amount', async () => {
  const frames = domSequence([
    {path:'/product/', amount:'99 ₽'},
    {path:'/cart/'},
    {path:'/cart/', amount:'700 ₽'},
  ]);
  assert.equal(await cartTotal(frames.evaluate, noDelay), 700);
  assert.equal(frames.calls(), 3);
  const updated = domSequence([{path:'/cart/', amount:'1\u202f400 ₽'}]);
  assert.equal(await cartTotal(updated.evaluate, noDelay), 1400);
});

test('cart total waits when the previous document has no cart markup', async () => {
  const frames = domSequence([{path:'/product/'}, {path:'/cart/'}, {path:'/cart/',amount:'700 ₽'}]);
  assert.equal(await cartTotal(frames.evaluate, noDelay), 700);
  assert.equal(frames.calls(), 3);
});

test('polling retries CDP navigation races but propagates script errors and times out on missing DOM', async () => {
  const frames = domSequence([new Error('{"code":-32000,"message":"Inspected target navigated or closed"}'),{path:'/cart/',amount:'700 ₽'}]);
  assert.equal(await cartTotal(frames.evaluate, noDelay), 700);
  assert.equal(frames.calls(),2);
  await assert.rejects(cartTotal(async () => { throw new Error('TypeError: stale DOM'); },noDelay), /TypeError: stale DOM/);
  let attempts = 0;
  await assert.rejects(waitForValue(async () => { attempts++; }, 'missing', noDelay), /Timed out: missing/);
  assert.equal(attempts, 4);
});
