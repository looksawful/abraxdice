export function evaluationValue(result) {
  if (result.exceptionDetails) {
    throw new Error(result.exceptionDetails.exception?.description || result.exceptionDetails.text || 'Runtime.evaluate failed');
  }
  return result.result?.value;
}

export async function cartTotal(until) {
  const amount = await until('location.pathname.endsWith("/cart/") && [...document.querySelectorAll("h2")].find(e=>e.textContent==="Итого")?.nextElementSibling?.textContent?.match(/\\d[\\d\\s\\u00a0\\u202f]*/)?.[0]');
  return Number(amount.replace(/\D/g, ''));
}
