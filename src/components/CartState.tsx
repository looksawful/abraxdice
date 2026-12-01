'use client';
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { SET_CART_KEY, addSetItem, editSetItem, readSetCart, type SetCartItem } from '@/lib/setCart';
import type { SetConfiguration } from '@/lib/setPrototype';
type CartValue = { items: SetCartItem[]; count: number; ready: boolean; add: (config: SetConfiguration) => void; edit: (id: string, config: SetConfiguration) => boolean; change: (id: string, delta: number) => void; remove: (id: string) => void; clear: () => void };
const CartContext = createContext<CartValue | null>(null);
export function CartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<SetCartItem[]>([]);
  const [ready, setReady] = useState(false);
  const current = useRef(items);
  const commit = (next: SetCartItem[]) => { current.current = next; setItems(next); };
  useEffect(() => { try { commit(readSetCart(localStorage.getItem(SET_CART_KEY))); } catch {} setReady(true); }, []);
  useEffect(() => { if (ready) try { localStorage.setItem(SET_CART_KEY, JSON.stringify(items)); } catch {} }, [items, ready]);
  return <CartContext.Provider value={{ items, ready, count: items.reduce((sum, item) => sum + item.quantity, 0),
    add(config) { commit(addSetItem(current.current, config, crypto.randomUUID())); },
    edit(id, config) { if (!current.current.some(item => item.id === id)) return false; commit(editSetItem(current.current, id, config)); return true; },
    change(id, delta) { if (!Number.isInteger(delta)) return; commit(current.current.flatMap(item => item.id !== id ? [item] : item.quantity + delta <= 0 ? [] : [{ ...item, quantity: Math.min(99, item.quantity + delta) }])); },
    remove(id) { commit(current.current.filter(item => item.id !== id)); }, clear() { commit([]); },
  }}>{children}</CartContext.Provider>;
}
export function useCart() { const value = useContext(CartContext); if (!value) throw Error('Missing CartProvider'); return value; }
