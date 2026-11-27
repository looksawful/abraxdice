import type { DiceShape } from './catalog';

export const initialSetSlots: DiceShape[] = ['d4', 'd6', 'd8', 'd10', 'd12', 'd%'];

export function swapSetDie(active: DiceShape, slots: DiceShape[], index: number) {
  const next = slots.slice();
  const selected = next[index];
  next[index] = active;
  return { active: selected, slots: next };
}
