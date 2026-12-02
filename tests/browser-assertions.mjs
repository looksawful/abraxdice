export function evaluationValue(result) {
  if (result.exceptionDetails) {
    throw new Error(result.exceptionDetails.exception?.description || result.exceptionDetails.text || 'Runtime.evaluate failed');
  }
  return result.result?.value;
}

export function isNavigationRaceError(error) {
  return error instanceof Error && error.message.includes('"code":-32000')
    && error.message.includes('Inspected target navigated or closed');
}

// Shared by the real CDP browser suite and deterministic regression tests.
export async function waitForValue(evaluate, expression, {
  attempts = 150,
  pause = () => new Promise(resolve => setTimeout(resolve, 100)),
  check = () => {},
  onTimeout = () => '',
} = {}) {
  for (let attempt = 0; attempt < attempts; attempt++) {
    let value;
    try { value = await evaluate(expression); }
    catch (error) { if (!isNavigationRaceError(error)) throw error; }
    if (value) return value;
    check();
    if (attempt + 1 < attempts) await pause();
  }
  throw new Error('Timed out: ' + expression + await onTimeout());
}

export async function cartTotal(evaluate, options) {
  const amount = await waitForValue(evaluate,
    'location.pathname.endsWith("/cart/") && document.querySelector("main .cart-page .cart-summary .cart-total")?.textContent?.match(/\\d[\\d\\s\\u00a0\\u202f]*/)?.[0]',
    options);
  return Number(amount.replace(/\D/g, ''));
}
