import { cloneSet, priceForSet, readSetDraft, sameSet } from './setPrototype.ts';
import type { SetConfiguration, SetPricing } from './setPrototype.ts';
export type SetCartItem = { id: string; config: SetConfiguration; quantity: number };
export const SET_CART_KEY = 'abraxdice:set-cart:v1';
export function addSetItem(items: SetCartItem[], config: SetConfiguration, id: string): SetCartItem[] {
  const existing = items.find(item => sameSet(item.config, config));
  if (existing) return items.map(item => item.id === existing.id ? { ...item, quantity: Math.min(99, item.quantity + 1) } : item);
  return [...items, { id, config: cloneSet(config), quantity: 1 }];
}
export function editSetItem(items: SetCartItem[], id: string, config: SetConfiguration): SetCartItem[] {
  return items.map(item => item.id === id ? { ...item, config: cloneSet(config) } : item);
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
      seen.add(value.id);
      return [{ id: value.id, config, quantity: value.quantity }];
    });
  } catch { return []; }
}
export function setCartTotal(items: SetCartItem[], pricing?: SetPricing): number {
  return items.reduce((sum, item) => sum + priceForSet(item.config, pricing) * item.quantity, 0);
}
