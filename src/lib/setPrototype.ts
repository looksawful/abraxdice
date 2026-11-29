import type { DiceShape } from './catalog.ts';

export const setPalette = [
  { id: 'black', name: 'Чёрный', swatch: '#000000', preview: '#333438' },
  { id: 'green', name: 'Зелёный', swatch: '#196641', preview: '#186b45' },
  { id: 'red', name: 'Красный', swatch: '#a62d35', preview: '#a62d35' },
  { id: 'blue', name: 'Синий', swatch: '#215ba8', preview: '#245da9' },
  { id: 'purple', name: 'Фиолетовый', swatch: '#70468b', preview: '#70468b' },
  { id: 'amber', name: 'Янтарный', swatch: '#c48625', preview: '#c48625' },
] as const;
export const setFonts = [
  { id: 'nova-flat', name: 'Nova Flat Book' },
  { id: 'avqest', name: 'AvQest' },
  { id: 'renata-cat', name: 'Renata CAT' },
  { id: 'gothica', name: 'Gothica Bold' },
] as const;
export const setFillers = [
  { id: 'none', name: 'Без наполнителя' }, { id: 'glow', name: 'Люминофор' },
  { id: 'moss', name: 'Ягель' }, { id: 'glass', name: 'Зеркальная крошка' },
  { id: 'foil', name: 'Поталь' }, { id: 'glitter', name: 'Глиттер' },
  { id: 'black-streaks', name: 'Чёрные подтёки' }, { id: 'white-streaks', name: 'Белые подтёки' },
  { id: 'stones', name: 'Камни' },
] as const;
export type SetColor = typeof setPalette[number]['id'];
export type SetFont = typeof setFonts[number]['id'];
export type SetFiller = typeof setFillers[number]['id'];
export type SetDraft = {
  color: SetColor;
  d4Variant: 0 | 1;
  font: SetFont;
  ink: 'gold' | 'silver';
  filler: SetFiller;
};
export const SET_DRAFT_KEY = 'abraxdice:set-draft:v1';

export function createSetDraft(): SetDraft {
  return { color: 'black',
    d4Variant: 0, font: 'nova-flat', ink: 'gold', filler: 'none' };
}

export function setSetColor(draft: SetDraft, color: SetColor): SetDraft {
  return { ...draft, color };
}

export function readSetDraft(raw: string | null): SetDraft | null {
  try {
    const value: unknown = JSON.parse(raw || 'null');
    if (!value || typeof value !== 'object') return null;
    const draft = value as SetDraft & { colors?: Partial<Record<DiceShape, SetColor>> };
    const color = draft.color ?? draft.colors?.d20;
    if (!setPalette.some(item => item.id === color)) return null;
    if (draft.d4Variant !== 0 && draft.d4Variant !== 1) return null;
    if (!setFonts.some(font => font.id === draft.font) || !setFillers.some(filler => filler.id === draft.filler)) return null;
    if (draft.ink !== 'gold' && draft.ink !== 'silver') return null;
    return { color,
      d4Variant: draft.d4Variant, font: draft.font, ink: draft.ink, filler: draft.filler };
  } catch { return null; }
}

export function getSetModel(shape: DiceShape, draft: SetDraft): string {
  if (shape === 'd4' && draft.d4Variant === 1) return 'd4-3';
  if (shape === 'd4' && draft.font === 'renata-cat') return 'd4-1';
  if (draft.font !== 'nova-flat') return `${shape === 'd%' ? 'd00' : shape}-${draft.font}`;
  return shape === 'd4' ? 'd4-1' : shape === 'd6' ? 'd6-1' : shape === 'd%' ? 'd00' : shape;
}

export const initialSetSlots: DiceShape[] = ['d4', 'd6', 'd8', 'd10', 'd12', 'd%'];

export function swapSetDie(active: DiceShape, slots: DiceShape[], index: number) {
  const next = slots.slice();
  const selected = next[index];
  next[index] = active;
  return { active: selected, slots: next };
}
