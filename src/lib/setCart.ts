import { cloneSet, describeSet, formatSetPrice, priceForSet, readSetDraft, readyMadeSets, sameSet } from './setPrototype.ts';
import type { SetConfiguration, SetPricing } from './setPrototype.ts';
export type SetCartItem = { id: string; config: SetConfiguration; quantity: number; readySetId?: string };
export const SET_CART_KEY = 'abraxdice:set-cart:v1';
export function addSetItem(items: SetCartItem[], config: SetConfiguration, id: string, readySetId?: string): SetCartItem[] {
  const existing = items.find(item => readySetId ? item.readySetId === readySetId : !item.readySetId && sameSet(item.config, config));
  if (existing) return items.map(item => item.id === existing.id ? { ...item, quantity: Math.min(99, item.quantity + 1) } : item);
  return [...items, { id, config: cloneSet(config), quantity: 1, ...(readySetId ? { readySetId } : {}) }];
}
export function editSetItem(items: SetCartItem[], id: string, config: SetConfiguration): SetCartItem[] {
  return items.map(item => item.id === id && !item.readySetId ? { ...item, config: cloneSet(config) } : item);
}
export function readSetCart(raw: string | null): SetCartItem[] {
  try {
    const parsed: unknown = JSON.parse(raw || '[]');
    if (!Array.isArray(parsed)) return [];
    const seen = new Set<string>();
    return parsed.flatMap(value => {
      if (!value || typeof value !== 'object' || typeof value.id !== 'string' || !value.id || seen.has(value.id)
        || !Number.isInteger(value.quantity) || value.quantity < 1 || value.quantity > 99) return [];
      const config = readSetDraft(JSON.stringify(value.config));
      if (!config) return [];
      const product = readyMadeSets.find(set => set.id === value.readySetId);
      if (value.readySetId !== undefined && !product) return [];
      seen.add(value.id);
      return [{ id: value.id, config: product ? cloneSet(product.config) : config, quantity: value.quantity, ...(product ? { readySetId: product.id } : {}) }];
    });
  } catch { return []; }
}
export const cartReadySet = (item: SetCartItem) => readyMadeSets.find(set => set.id === item.readySetId);
export const cartSetPrice = (item: SetCartItem, pricing?: SetPricing) => cartReadySet(item)?.priceKopecks ?? priceForSet(item.config, pricing);
export function setCartTotal(items: SetCartItem[], pricing?: SetPricing): number {
  return items.reduce((sum, item) => sum + cartSetPrice(item, pricing) * item.quantity, 0);
}

export function cartOrderMessage(items: SetCartItem[]): string {
  if (!items.length) return '';
  return ['Хочу заказать:', ...items.map(item => {
    const product = cartReadySet(item);
    return `${product ? product.title + ' (' + product.id + ')' : 'Свой набор: ' + describeSet(item.config)} × ${item.quantity} — ${formatSetPrice(cartSetPrice(item) * item.quantity, !product)}`;
  }), 'Итого без доставки: ' + formatSetPrice(setCartTotal(items), items.some(item => !cartReadySet(item)))].join('\n');
}
