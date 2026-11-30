import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';

const read = name => readFileSync(path.resolve(process.cwd(), name), 'utf8');
const shell = read('src/components/SiteShell.tsx');
const cart = read('src/components/CartView.tsx');
const config = read('src/components/SetConfiguratorPrototype.tsx');
const patterns = read('src/styles/patterns.css');
const pages = read('src/styles/pages.css');
const pkg = JSON.parse(read('package.json'));

test('one free tree-shaken Lucide pack, with specific imports only', () => {
 assert.ok(pkg.dependencies?.['lucide-react']);
 for (const ui of [shell,cart,config]) { assert.match(ui, /import \{[^}]+\} from 'lucide-react'/); assert.doesNotMatch(ui, /import \* as .*lucide-react/); }
});

test('basket uses an accessible outline glyph', () => {
  assert.match(shell, /<ShoppingBag\s+className="icon"\s+aria-hidden="true"\s*\/>/);
  assert.match(shell, /aria-label=\{'Корзина, товаров: '/);
  assert.doesNotMatch(shell, /hamburger-lines|<svg/);
  assert.doesNotMatch(pages, /\.hamburger-lines/);
});

test('quantity icons keep native buttons with descriptive labels and numeric live region', () => {
 assert.match(cart, /aria-label="Уменьшить количество наборов"/);
 assert.match(cart, /aria-label="Увеличить количество наборов"/);
 assert.match(cart, /<Minus.*aria-hidden="true"/); assert.match(cart, /<Plus.*aria-hidden="true"/);
 assert.match(cart, /<span aria-live="polite">\{item.quantity\}<\/span>/);
});

test('add to cart maintains visible text plus a decorative bag symbol', () => {
 const detail=read('src/components/ProductDetail.tsx');
 assert.match(detail, /В корзину <ShoppingBag className="icon" aria-hidden="true"/);
 assert.match(config, /'В корзину'/);
 assert.match(patterns, /stroke-width: 1.8/);
});
