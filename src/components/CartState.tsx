'use client';
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { SET_CART_KEY, addSetItem, editSetItem, readSetCart, type SetCartItem } from '@/lib/setCart';
import type { SetConfiguration } from '@/lib/setPrototype';
type CartPersistence = 'local' | 'session' | 'memory';
const TEMPORARY_CART_KEY = 'abraxdice:set-cart:temporary:v1';
type CartValue = { items: SetCartItem[]; count: number; ready: boolean; persistence: CartPersistence; add: (config: SetConfiguration, readySetId?: string) => void; edit: (id: string, config: SetConfiguration) => boolean; change: (id: string, delta: number) => void; remove: (id: string) => void; clear: () => void };
const CartContext = createContext<CartValue | null>(null);
export function CartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<SetCartItem[]>([]);
  const [ready, setReady] = useState(false);
  const current = useRef(items);
  const persistenceRef = useRef<CartPersistence>('memory');
  const [persistence, setPersistence] = useState<CartPersistence>('memory');
  const selectPersistence = (mode: CartPersistence) => { persistenceRef.current = mode; setPersistence(mode); };
  const persist = (next: SetCartItem[]) => {
    const raw = JSON.stringify(next);
    if (persistenceRef.current === 'local') {
      try { localStorage.setItem(SET_CART_KEY, raw); return; }
      catch { selectPersistence('session'); }
    }
    if (persistenceRef.current === 'session') {
      try { sessionStorage.setItem(TEMPORARY_CART_KEY, raw); return; }
      catch { selectPersistence('memory'); }
    }
  };
  const commit = (next: SetCartItem[]) => {
    current.current = next;
    persist(next); // Write before navigation can replace the document.
    setItems(next);
  };
  useEffect(() => {
    // A temporary cart stays separate for this tab, including if local storage recovers.
    let temporary: string | null = null;
    try { temporary = sessionStorage.getItem(TEMPORARY_CART_KEY); } catch {}
    if (temporary !== null) {
      selectPersistence('session');
      commit(readSetCart(temporary));
    } else {
      try {
        const saved = localStorage.getItem(SET_CART_KEY);
        selectPersistence('local');
        commit(readSetCart(saved));
      } catch {
        // Never overwrite an existing local cart when its read failed.
        selectPersistence('session');
        commit([]);
      }
    }
    setReady(true);
  }, []);
  return <CartContext.Provider value={{ items, ready, persistence, count: items.reduce((sum, item) => sum + item.quantity, 0),
    add(config, readySetId) { commit(addSetItem(current.current, config, crypto.randomUUID(), readySetId)); },
    edit(id, config) { if (!current.current.some(item => item.id === id && !item.readySetId)) return false; commit(editSetItem(current.current, id, config)); return true; },
    change(id, delta) { if (!Number.isInteger(delta)) return; commit(current.current.flatMap(item => item.id !== id ? [item] : item.quantity + delta <= 0 ? [] : [{ ...item, quantity: Math.min(99, item.quantity + delta) }])); },
    remove(id) { commit(current.current.filter(item => item.id !== id)); }, clear() { commit([]); },
  }}>{children}</CartContext.Provider>;
}
export function useCart() { const value = useContext(CartContext); if (!value) throw Error('Missing CartProvider'); return value; }
