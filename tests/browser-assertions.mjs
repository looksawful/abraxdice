import assert from 'node:assert/strict';
import { createReadStream, existsSync, readFileSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, resolve, sep } from 'node:path';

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

export async function localBase(t) {
  const root = resolve('out');
  assert.ok(existsSync(join(root, 'index.html')), 'Run npm run build before the browser test');
  const html = readFileSync(join(root, 'index.html'), 'utf8');
  const basePath = html.includes('/abraxdice/_next/') ? '/abraxdice' : '';
  const types = {
    '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml',
    '.woff2': 'font/woff2', '.webp': 'image/webp', '.png': 'image/png',
    '.jpg': 'image/jpeg', '.mp4': 'video/mp4', '.glb': 'model/gltf-binary', '.json': 'application/json',
  };
  const server = createServer((request, response) => {
    const pathname = new URL(request.url || '/', 'http://localhost').pathname;
    if (basePath && !pathname.startsWith(basePath + '/')) {
      response.writeHead(404).end();
      return;
    }
    const path = resolve(root, '.' + decodeURIComponent(pathname.slice(basePath.length)));
    if (path !== root && !path.startsWith(root + sep)) {
      response.writeHead(403).end();
      return;
    }
    try {
      const file = statSync(path).isDirectory() ? join(path, 'index.html') : path;
      response.writeHead(200, { 'Content-Type': types[extname(file)] || 'application/octet-stream' });
      createReadStream(file).pipe(response);
    } catch {
      response.writeHead(404).end();
    }
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(() => new Promise(resolve => server.close(resolve)));
  return 'http://127.0.0.1:' + server.address().port + basePath + '/';
}
