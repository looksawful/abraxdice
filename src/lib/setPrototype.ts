import type { DiceShape } from './catalog.ts';

export const setPalette = [
  { id: 'black', name: 'Чёрный', swatch: '#000000', preview: '#333438' },
  { id: 'green', name: 'Зелёный', swatch: '#196641', preview: '#186b45' },
  { id: 'red', name: 'Красный', swatch: '#a62d35', preview: '#a62d35' },
  { id: 'blue', name: 'Синий', swatch: '#215ba8', preview: '#245da9' },
  { id: 'purple', name: 'Фиолетовый', swatch: '#70468b', preview: '#70468b' },
  { id: 'amber', name: 'Янтарный', swatch: '#c48625', preview: '#c48625' },
  { id: 'clear', name: 'Бесцветный', swatch: '#c8ced2', preview: '#d7dfe4' },
] as const;
export const setInks = [
  { id: 'gold', name: 'Золото' },
  { id: 'silver', name: 'Серебро' },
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
export type SetInk = typeof setInks[number]['id'];
export type SetFont = typeof setFonts[number]['id'];
export type SetFiller = typeof setFillers[number]['id'];
export const setDieForms = {
  d4: [{ id: 'stela', name: 'Стела' }, { id: 'crystal', name: 'Кристалл' }],
  d6: [{ id: 'cube', name: 'Куб' }],
  d8: [{ id: 'standard', name: 'Стандарт' }],
  d10: [{ id: 'standard', name: 'Стандарт' }],
  d12: [{ id: 'standard', name: 'Стандарт' }],
  d20: [{ id: 'standard', name: 'Стандарт' }],
  'd%': [{ id: 'standard', name: 'Стандарт' }],
} as const satisfies Record<DiceShape, readonly { id: string; name: string }[]>;
export type DiceForms = { [K in DiceShape]: typeof setDieForms[K][number]['id'] };
export type SetDraft = { color: SetColor; forms: DiceForms; font: SetFont; ink: SetInk; filler: SetFiller };
export const SET_DRAFT_KEY = 'abraxdice:set-draft:v2';
export const PREVIOUS_SET_DRAFT_KEY = 'abraxdice:set-draft:v1';
export const SET_ACCENT_KEY = 'abraxdice:set-accent:v1';
export const DEFAULT_SET_COLOR: SetColor = 'red';
export const DEFAULT_SET_INK: SetInk = 'gold';
export const setDice = ['d4', 'd6', 'd8', 'd10', 'd12', 'd20', 'd%'] as const satisfies readonly DiceShape[];
export const initialSetSlots = ['d4', 'd6', 'd8', 'd10', 'd12', 'd%'] as const;
export function createSetDraft(): SetDraft {
  return { color: DEFAULT_SET_COLOR, forms: { d4: 'stela', d6: 'cube', d8: 'standard', d10: 'standard', d12: 'standard', d20: 'standard', 'd%': 'standard' }, font: 'nova-flat', ink: DEFAULT_SET_INK, filler: 'none' };
}
export function readSetAccent(raw: string | null, draft?: SetDraft): Pick<SetDraft, 'color' | 'ink'> | null {
  const [storedColor, storedInk] = raw?.split(':') ?? [];
  const color = setPalette.find(({ id }) => id === storedColor)?.id;
  if (!color) return null;
  const ink = setInks.find(({ id }) => id === storedInk)?.id
    ?? (draft?.color === color ? draft.ink : DEFAULT_SET_INK);
  return { color, ink };
}
export function cloneSet(draft: SetDraft): SetDraft { return { ...draft, forms: { ...draft.forms } }; }
export function setSetColor(draft: SetDraft, color: SetColor): SetDraft { return { ...draft, color }; }
export function setForm<K extends DiceShape>(draft: SetDraft, die: K, form: DiceForms[K]): SetDraft {
  return { ...draft, forms: { ...draft.forms, [die]: form } };
}
export function readSetDraft(raw: string | null): SetDraft | null {
  try {
    const value: unknown = JSON.parse(raw || 'null');
    if (!value || typeof value !== 'object') return null;
    const data = value as Record<string, unknown>;
    const oldColors = data.colors && typeof data.colors === 'object' ? data.colors as Record<string, unknown> : {};
    const color = setPalette.find(item => item.id === (data.color ?? oldColors.d20))?.id;
    const font = setFonts.find(item => item.id === data.font)?.id;
    const filler = setFillers.find(item => item.id === data.filler)?.id;
    if (!color || !font || !filler || (data.ink !== 'gold' && data.ink !== 'silver')) return null;
    let forms: DiceForms;
    if (data.forms === undefined) {
      if (data.d4Variant !== 0 && data.d4Variant !== 1) return null;
      forms = { ...createSetDraft().forms, d4: data.d4Variant === 1 ? 'crystal' : 'stela' };
    } else {
      if (!data.forms || typeof data.forms !== 'object' || Array.isArray(data.forms)) return null;
      const candidate = data.forms as Record<string, unknown>;
      if (Object.keys(candidate).length !== 7 || !setDice.every(die => setDieForms[die].some(form => form.id === candidate[die]))) return null;
      forms = Object.fromEntries(setDice.map(die => [die, candidate[die]])) as DiceForms;
    }
    return { color, font, filler, ink: data.ink, forms };
  } catch { return null; }
}
export function getSetModel(shape: DiceShape, draft: SetDraft): string {
  if (shape === 'd4' && draft.forms.d4 === 'crystal') return 'd4-3';
  if (shape === 'd4' && draft.font === 'renata-cat') return 'd4-1';
  if (draft.font !== 'nova-flat') return `${shape === 'd%' ? 'd00' : shape}-${draft.font}`;
  return shape === 'd4' ? 'd4-1' : shape === 'd6' ? 'd6-1' : shape === 'd%' ? 'd00' : shape;
}
export function setThumbnail(shape: DiceShape, draft: SetDraft): string {
  // Clear uses the nearest neutral fallback until a dedicated translucent render is supplied.
  return `/models/set-prototype/${getSetModel(shape, draft)}-${draft.color === 'clear' ? 'black' : draft.color}${draft.ink === 'silver' ? '-silver' : ''}.webp`;
}
export function sameSet(a: SetDraft, b: SetDraft): boolean {
  return a.color === b.color && a.font === b.font && a.ink === b.ink && a.filler === b.filler && setDice.every(die => a.forms[die] === b.forms[die]);
}
export type SetPricing = { base: number; fillerPerDie: Record<Exclude<SetFiller, 'none'>, number> };
// Preview values in kopecks, awaiting the seller's real price list. Never an accepted order quote.
export const previewSetPricing: SetPricing = { base: 70000, fillerPerDie: { glow: 10000, moss: 10000, glass: 10000, foil: 10000, glitter: 10000, 'black-streaks': 10000, 'white-streaks': 10000, stones: 10000 } };
export function priceForSet(draft: SetDraft, pricing: SetPricing = previewSetPricing): number {
  return pricing.base + (draft.filler === 'none' ? 0 : 7 * pricing.fillerPerDie[draft.filler]);
}
export function describeSet(draft: SetDraft): string {
  return [setPalette.find(item => item.id === draft.color)?.name, setFonts.find(item => item.id === draft.font)?.name,
    draft.ink === 'gold' ? 'Золото' : 'Серебро', setFillers.find(item => item.id === draft.filler)?.name,
    ...setDice.filter(die => setDieForms[die].length > 1).map(die => `${die.toUpperCase()}: ${setDieForms[die].find(form => form.id === draft.forms[die])?.name}`)].join(' · ');
}
export const formatSetPrice = (kopecks: number) => new Intl.NumberFormat('ru-RU', { style: 'currency', currency: 'RUB', maximumFractionDigits: 0 }).format(kopecks / 100);
export type SetProduct = { id: string; title: string; config: SetDraft; available: number | null };
// Existing demonstration catalog. null means stock is unconfirmed, not an available quantity.
export const setProducts: SetProduct[] = Array.from({ length: 9 }, (_, index) => ({
  id: `demo-${index + 1}`, title: `Набор ${String(index + 1).padStart(2, '0')}`,
  config: { ...createSetDraft(), color: setPalette[index % 6].id, font: setFonts[index % setFonts.length].id }, available: null,
}));
export function findReadySet(config: SetDraft, products: readonly SetProduct[] = setProducts): SetProduct | undefined {
  return products.find(product => product.available !== null && product.available > 0 && sameSet(product.config, config));
}
