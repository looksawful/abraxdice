import { launchSets } from '../content/launchSets.ts';
import { diceTypes, type DiceType } from './catalog.ts';

// Physical choices and provisional on-screen optics share stable IDs.
// The catalog and constructor share the same approved body-color palette.
export const availableBodyColors = [
  { id: 'black', name: 'Чёрный', swatch: '#000000', preview: '#333438', shell: '#000000', previewSwatch: '#000000', tint: '#85818a', rim: [.78,.87,1], thumbnail: 'black' },
  { id: 'green', name: 'Зелёный', swatch: '#196641', preview: '#186b45', shell: '#196641', previewSwatch: '#1E6542', tint: '#58d096', rim: [.38,1,.66], thumbnail: 'green' },
  { id: 'red', name: 'Красный', swatch: '#a62d35', preview: '#a62d35', shell: '#A62D35', previewSwatch: '#A52F37', tint: '#dc5965', rim: [1,.39,.36], thumbnail: 'red' },
  { id: 'blue', name: 'Синий', swatch: '#215ba8', preview: '#245da9', shell: '#215BA8', previewSwatch: '#205DA6', tint: '#6aa7ed', rim: [.37,.67,1], thumbnail: 'blue' },
  { id: 'purple', name: 'Фиолетовый', swatch: '#70468b', preview: '#70468b', shell: '#70468b', previewSwatch: '#6F488A', tint: '#b18bce', rim: [.68,.4,1], thumbnail: 'purple' },
  { id: 'amber', name: 'Янтарный', swatch: '#c48625', preview: '#c48625', shell: '#c48625', previewSwatch: '#C3862E', tint: '#efbf79', rim: [1,.68,.33], thumbnail: 'amber' },
  { id: 'clear', name: 'Бесцветный', swatch: '#c8ced2', preview: '#d7dfe4', shell: '#c8ced2', previewSwatch: '#C8CED2', tint: '#fafafa', rim: [1,1,1], thumbnail: 'black' },
  { id: 'water-blue', name: 'Синяя вода', swatch: '#63add9', preview: '#63add9', shell: '#63add9', previewSwatch: '#63add9', tint: '#a1d9fa', rim: [.55,.83,1], thumbnail: 'blue' },
  { id: 'water-turquoise', name: 'Бирюзовая вода', swatch: '#33b9ae', preview: '#33b9ae', shell: '#33b9ae', previewSwatch: '#33b9ae', tint: '#83e7dc', rim: [.35,1,.91], thumbnail: 'green' },
  { id: 'yellow', name: 'Жёлтый', swatch: '#dbbd32', preview: '#dbbd32', shell: '#dbbd32', previewSwatch: '#dbbd32', tint: '#f3e28c', rim: [1,.91,.35], thumbnail: 'amber' },
  { id: 'brown', name: 'Коричневый', swatch: '#754632', preview: '#754632', shell: '#754632', previewSwatch: '#754632', tint: '#ad7854', rim: [1,.59,.37], thumbnail: 'amber' },
  { id: 'warm-red', name: 'Тёплый красный', swatch: '#c5472d', preview: '#c5472d', shell: '#c5472d', previewSwatch: '#c5472d', tint: '#ef8463', rim: [1,.52,.33], thumbnail: 'red' },
  { id: 'red-white', name: 'Красно-белый', swatch: '#a62d35', preview: '#a62d35', shell: '#A62D36', previewSwatch: 'linear-gradient(135deg,#a62d35 50%,#f1e8e4 50%)', tint: '#dc5965', rim: [1,.68,.67], thumbnail: 'red' },
  { id: 'red-green', name: 'Красно-зелёный', swatch: '#196641', preview: '#a62d35', shell: '#A62D37', previewSwatch: 'linear-gradient(135deg,#a62d35 50%,#196641 50%)', tint: '#dc5965', rim: [.73,1,.75], thumbnail: 'green' },
  { id: 'yellow-green', name: 'Жёлто-зелёный', swatch: '#b3bd39', preview: '#dbbd32', shell: '#dbbd33', previewSwatch: 'linear-gradient(135deg,#dbbd32 50%,#196641 50%)', tint: '#f3e28c', rim: [.74,1,.41], thumbnail: 'green' },
  { id: 'red-green-dark', name: 'Дымчатый красно-зелёный', swatch: '#523225', preview: '#833b28', shell: '#833b28', previewSwatch: 'linear-gradient(135deg,#833b28 50%,#234a30 50%)', tint: '#c46e47', rim: [.76,.83,.5], thumbnail: 'black' },
] as const;
export const bodyColors = availableBodyColors;
export type CastShell = typeof bodyColors[number]['shell'];
export const numeralColors = [
  { id: 'gold', name: 'Золото', paint: '#d49b38', metalness: .69, roughness: .33 },
  { id: 'silver', name: 'Серебро', paint: '#c4c8ce', metalness: .69, roughness: .33 },
  { id: 'white', name: 'Белый', paint: '#f1f0eb', metalness: 0, roughness: .55 },
  { id: 'black', name: 'Чёрный', paint: '#161616', metalness: 0, roughness: .55 },
] as const;
export const numeralFonts = [
  { id: 'nova-flat', name: 'Nova Flat Book' },
  { id: 'avqest', name: 'AvQest' },
  { id: 'renata-cat', name: 'Renata CAT' },
  { id: 'gothica', name: 'Gothica Bold' },
] as const;
export const availableFillers = [
  { id: 'none', name: 'Без наполнителя' },
  { id: 'foil', name: 'Поталь' },
] as const;
export const fillers = [
  ...availableFillers,
  { id: 'glow', name: 'Люминофор' },
  { id: 'moss', name: 'Ягель' },
  { id: 'glass', name: 'Зеркальная крошка' }, { id: 'glitter', name: 'Глиттер' },
  { id: 'glitter-red', name: 'Красный глиттер' },
  { id: 'glitter-green', name: 'Зелёный глиттер' },
  { id: 'glitter-rainbow', name: 'Радужный глиттер' },
  { id: 'glitter-clear', name: 'Прозрачный глиттер' },
  { id: 'black-streaks', name: 'Чёрные подтёки' }, { id: 'white-streaks', name: 'Белые подтёки' },
  { id: 'stones', name: 'Камни' },
] as const;

export type BodyColor = typeof bodyColors[number]['id'];
export const twoToneSecondary: Partial<Record<BodyColor, string>> = {
  'red-white': '#f1e8e4', 'red-green': '#196641', 'yellow-green': '#196641', 'red-green-dark': '#234a30',
};
export type NumeralColor = typeof numeralColors[number]['id'];
export type NumeralFont = typeof numeralFonts[number]['id'];
export type Filler = typeof fillers[number]['id'];

/** Supplier references are not photographs of our own cast samples. */
export const fillerReferences: Partial<Record<Filler,string>> = {
  glow: 'https://epoxymaster.ru/novinki/glow-in-the-dark-white-purple/',
  moss: 'https://epoxymaster.ru/mokh-i-tsvety/mokh-yagel-stabilizirovannyy/',
  glass: 'https://epoxymaster.ru/steklyannaya-kroshka/steklyannaya-kroshka-zerkalnaya-nabor-pod-metall/',
  foil: 'https://epoxymaster.ru/potal/potal-khlopya-zoloto-5g/',
};
export function fillerPreviewImage(id: Filler): string {
  return '/photos/filler-'+(id==='glitter-rainbow'?'glitter':id)+'.webp';
}

export const materials = [{ id: 'resin', name: 'Эпоксидная смола', orderAvailability: 'available' }] as const;
export type Material = typeof materials[number]['id'];
export type ShapeOrderAvailability = 'available' | 'unavailable';
type ShapeOption<Id extends string = string> = Readonly<{ id: Id; name: string; orderAvailability: ShapeOrderAvailability }>;
type FixedShapeDefinition = { shapePolicy: 'fixed'; defaultShape: ShapeOption; additionalShapes: readonly [] };
type ExpandableShapeDefinition = { shapePolicy: 'expandable'; defaultShape: ShapeOption; additionalShapes: readonly ShapeOption[] };
type ShapeDefinition = FixedShapeDefinition | ExpandableShapeDefinition;
export type ShapePolicy = ShapeDefinition['shapePolicy'];

export const diceCatalog = {
  d4: { shapePolicy: 'expandable', defaultShape: { id: 'crystal', name: 'Кристалл', orderAvailability: 'available' },
    additionalShapes: [{ id: 'pyramid', name: 'Стела', orderAvailability: 'available' }] },
  d6: { shapePolicy: 'expandable', defaultShape: { id: 'cube', name: 'Куб', orderAvailability: 'available' }, additionalShapes: [] },
  d8: { shapePolicy: 'expandable', defaultShape: { id: 'octahedron', name: 'Октаэдр', orderAvailability: 'available' }, additionalShapes: [] },
  d10: { shapePolicy: 'expandable', defaultShape: { id: 'pentagonal-trapezohedron', name: 'Пятиугольный трапецоэдр', orderAvailability: 'available' }, additionalShapes: [] },
  d12: { shapePolicy: 'expandable', defaultShape: { id: 'dodecahedron', name: 'Додекаэдр', orderAvailability: 'available' }, additionalShapes: [] },
  d20: { shapePolicy: 'fixed', defaultShape: { id: 'icosahedron', name: 'Икосаэдр', orderAvailability: 'available' }, additionalShapes: [] },
  'd%': { shapePolicy: 'expandable', defaultShape: { id: 'pentagonal-trapezohedron', name: 'Пятиугольный трапецоэдр', orderAvailability: 'available' }, additionalShapes: [] },
} as const satisfies Record<Exclude<DiceType, 'd20'>, ExpandableShapeDefinition> & {
  d20: FixedShapeDefinition & { defaultShape: ShapeOption<'icosahedron'> };
};

type DiceDefinition<T extends DiceType> = (typeof diceCatalog)[T];
export type DiceShape<T extends DiceType = DiceType> =
  | DiceDefinition<T>['defaultShape']['id']
  | DiceDefinition<T>['additionalShapes'][number]['id'];
export type Dice = { [T in DiceType]: { diceType: T; shape: DiceShape<T> } }[DiceType];
export type DiceForms = { [T in DiceType]: DiceShape<T> };

export interface SetStyle {
  material: Material;
  bodyColor: BodyColor;
  numeralFont: NumeralFont;
  numeralColor: NumeralColor;
  filler: Filler;
}
// The version disambiguates persisted D4 IDs after the Crystal/Pyramid rename.
const SET_CONFIGURATION_VERSION = 2 as const;
export type SetConfiguration = { schemaVersion: typeof SET_CONFIGURATION_VERSION; forms: DiceForms; style: SetStyle };

export function getDiceShapes<T extends DiceType>(diceType: T): readonly ShapeOption<DiceShape<T>>[] {
  const definition = diceCatalog[diceType];
  return [definition.defaultShape, ...definition.additionalShapes] as readonly ShapeOption<DiceShape<T>>[];
}
export function getOrderableShapes<T extends DiceType>(diceType: T) {
  return getDiceShapes(diceType).filter(shape => shape.orderAvailability === 'available');
}
export function canConfigureSet(configuration: SetConfiguration): boolean {
  return materials.some(material => material.id === configuration.style.material && material.orderAvailability === 'available')
    && availableBodyColors.some(color => color.id === configuration.style.bodyColor)
    && availableFillers.some(filler => filler.id === configuration.style.filler)
    && diceTypes.every(diceType => getOrderableShapes(diceType).some(shape => shape.id === configuration.forms[diceType]));
}

export const SET_DRAFT_KEY = 'abraxdice:set-draft:v2';
export const SET_ACCENT_KEY = 'abraxdice:set-accent:v1';
export const DEFAULT_SET_COLOR: BodyColor = 'red';
export const DEFAULT_SET_INK: NumeralColor = 'gold';
export { diceTypes };
export const initialSetSlots = ['d4', 'd6', 'd8', 'd10', 'd12', 'd%'] as const satisfies readonly DiceType[];

export function createSetDraft(): SetConfiguration {
  const forms = Object.fromEntries(diceTypes.map(diceType => [diceType, getOrderableShapes(diceType)[0]?.id ?? diceCatalog[diceType].defaultShape.id])) as DiceForms;
  return { schemaVersion: SET_CONFIGURATION_VERSION, forms, style: { material: 'resin', bodyColor: DEFAULT_SET_COLOR, numeralFont: 'nova-flat', numeralColor: DEFAULT_SET_INK, filler: 'none' } };
}
export function createRandomSet(excludeColor?: BodyColor): SetConfiguration {
  const pick = <T>(choices: readonly T[]): T => choices[Math.floor(Math.random() * choices.length)];
  const config = createSetDraft();
  config.forms.d4 = pick(getOrderableShapes('d4')).id;
  config.style.bodyColor = pick(availableBodyColors.filter(color => color.id !== excludeColor)).id;
  config.style.numeralFont = pick(numeralFonts).id;
  config.style.numeralColor = pick(numeralColors).id;
  config.style.filler = pick(availableFillers).id;
  return config;
}
export function readSetAccent(raw: string | null, draft?: SetConfiguration): Pick<SetStyle, 'bodyColor' | 'numeralColor'> | null {
  const [storedColor, storedInk] = raw?.split(':') ?? [];
  const bodyColor = bodyColors.find(({ id }) => id === storedColor)?.id;
  if (!bodyColor) return null;
  const numeralColor = numeralColors.find(({ id }) => id === storedInk)?.id
    ?? (draft?.style.bodyColor === bodyColor ? draft.style.numeralColor : DEFAULT_SET_INK);
  return { bodyColor, numeralColor };
}
export function cloneSet(configuration: SetConfiguration): SetConfiguration {
  return { schemaVersion: SET_CONFIGURATION_VERSION, forms: { ...configuration.forms }, style: { ...configuration.style } };
}
export function setBodyColor(configuration: SetConfiguration, bodyColor: BodyColor): SetConfiguration {
  return { ...configuration, style: { ...configuration.style, bodyColor } };
}
export function setForm<T extends DiceType>(configuration: SetConfiguration, diceType: T, shape: NoInfer<DiceShape<T>>): SetConfiguration {
  if (!getOrderableShapes(diceType).some(option => option.id === shape)) throw new Error('Shape is not available for this die');
  return { ...configuration, forms: { ...configuration.forms, [diceType]: shape } };
}
function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}
const legacyStandardShapes = { d8: 'octahedron', d10: 'pentagonal-trapezohedron', d12: 'dodecahedron', d20: 'icosahedron', 'd%': 'pentagonal-trapezohedron' } as const;
// The v1 configuration and original demo sets used these actual forms, not today's defaults.
const originalSetForms = { d4: 'crystal', d6: 'cube', ...legacyStandardShapes } as const satisfies DiceForms;
export function readSetDraft(raw: string | null): SetConfiguration | null {
  try {
    const data: unknown = JSON.parse(raw || 'null');
    if (!isRecord(data)) return null;
    const legacy = !Object.hasOwn(data, 'schemaVersion');
    if (!legacy && (data.schemaVersion !== SET_CONFIGURATION_VERSION || !isRecord(data.forms) || !isRecord(data.style))) return null;
    // Unversioned configurations used flat or nested style fields and the previous D4 IDs.
    const style = data.style === undefined ? data : data.style;
    if (!isRecord(style)) return null;
    const oldColors = isRecord(data.colors) ? data.colors : {};
    const bodyColor = bodyColors.find(item => item.id === (style.bodyColor ?? style.color ?? oldColors.d20))?.id;
    const numeralFont = numeralFonts.find(item => item.id === (style.numeralFont ?? style.font))?.id;
    const numeralColor = numeralColors.find(item => item.id === (style.numeralColor ?? style.ink))?.id;
    const filler = fillers.find(item => item.id === style.filler)?.id;
    const material = materials.find(item => item.id === (style.material ?? 'resin'))?.id;
    if (!bodyColor || !numeralFont || !numeralColor || !filler || !material) return null;
    let forms: DiceForms;
    if (data.forms === undefined) {
      if (data.d4Variant !== 0 && data.d4Variant !== 1) return null;
      forms = { ...originalSetForms, d4: data.d4Variant === 1 ? 'pyramid' : 'crystal' };
    } else {
      if (!isRecord(data.forms) || Object.keys(data.forms).length !== diceTypes.length) return null;
      const candidate = data.forms;
      const entries = diceTypes.map(diceType => {
        const storedShape = candidate[diceType];
        // The old 'standard' ID referred to these exact existing models.
        const shape = legacy && diceType === 'd4'
          ? storedShape === 'stela' ? 'crystal' : storedShape === 'crystal' ? 'pyramid' : undefined
          : legacy && storedShape === 'standard' && diceType in legacyStandardShapes
            ? legacyStandardShapes[diceType as keyof typeof legacyStandardShapes] : storedShape;
        return [diceType, getDiceShapes(diceType).find(option => option.id === shape)?.id] as const;
      });
      if (entries.some(([, shape]) => shape === undefined)) return null;
      forms = Object.fromEntries(entries) as DiceForms;
    }
    return { schemaVersion: SET_CONFIGURATION_VERSION, forms, style: { material, bodyColor, numeralFont, numeralColor, filler } };
  } catch { return null; }
}
type ModelAssets = Readonly<Record<NumeralFont, string | null>>;
function fontModels(prefix: string, defaultModel = prefix): ModelAssets {
  return { 'nova-flat': defaultModel, avqest: prefix + '-avqest', 'renata-cat': prefix + '-renata-cat', gothica: prefix + '-gothica' };
}

// An absent or defective engraving is never replaced with a different font.
const modelAssetsByShape: { [T in DiceType]: Record<DiceShape<T>, ModelAssets> } = {
  d4: {
    crystal: { ...fontModels('d4', 'd4-1'), 'renata-cat': null },
    pyramid: { 'nova-flat': null, avqest: null, 'renata-cat': 'd4-3', gothica: null },
  },
  d6: { cube: fontModels('d6', 'd6-1') },
  d8: { octahedron: fontModels('d8') },
  d10: { 'pentagonal-trapezohedron': fontModels('d10') },
  d12: { dodecahedron: fontModels('d12') },
  d20: { icosahedron: fontModels('d20') },
  'd%': { 'pentagonal-trapezohedron': fontModels('d00') },
};
export function getEngravedSetModel<T extends DiceType>(diceType: T, form: DiceShape<T>, font: NumeralFont): string | null {
  return modelAssetsByShape[diceType][form][font];
}

// A fallback may change the engraving, but never the physical shape.
export function getShapeModel<T extends DiceType>(diceType: T, form: DiceShape<T>): string | null {
  for (const font of numeralFonts) {
    const model = getEngravedSetModel(diceType, form, font.id);
    if (model) return model;
  }
  return null;
}
export function getSetModel<T extends DiceType>(diceType: T, configuration: SetConfiguration): string {
  const form = configuration.forms[diceType];
  const model = getEngravedSetModel(diceType, form, configuration.style.numeralFont) ?? getShapeModel(diceType, form);
  if (!model) throw new Error('No model for the selected die shape');
  return model;
}
export function setModelPath(model: string): string {
  return `/models/set-prototype/${model}.glb`;
}

export function setModelUrl(model: string, basePath = ''): string {
  // Public model filenames stay the same when the geometry is updated.
  return `${basePath}${setModelPath(model)}?v=3`;
}

export function modelThumbnail(model: string, bodyColor: BodyColor, numeralColor: NumeralColor): string {
  // Legacy renders cover six pigments and gold/silver ink; other choices use an indicative render.
  return '/models/set-prototype/' + model + '-' + bodyColors.find(item => item.id === bodyColor)!.thumbnail + (numeralColor === 'silver' ? '-silver' : '') + '.webp';
}
export function setThumbnail(diceType: DiceType, configuration: SetConfiguration): string {
  const { bodyColor, numeralColor } = configuration.style;
  return modelThumbnail(getSetModel(diceType, configuration), bodyColor, numeralColor);
}
export function sameSet(a: SetConfiguration, b: SetConfiguration): boolean {
  return a.style.material === b.style.material && a.style.bodyColor === b.style.bodyColor
    && a.style.numeralFont === b.style.numeralFont && a.style.numeralColor === b.style.numeralColor
    && a.style.filler === b.style.filler && diceTypes.every(diceType => a.forms[diceType] === b.forms[diceType]);
}
export type SetPricing = { base: number; fillerPerDie: Record<Exclude<Filler, 'none'>, number> };
// Preview values in kopecks, awaiting the seller's real price list. Never an accepted order quote.
export const previewSetPricing: SetPricing = { base: 140000, fillerPerDie: { glow: 0, moss: 0, glass: 0, foil: 0, glitter: 0, 'black-streaks': 0, 'white-streaks': 0, stones: 0, 'glitter-red': 0, 'glitter-green': 0, 'glitter-rainbow': 0, 'glitter-clear': 0 } };
export function priceForSet(configuration: SetConfiguration, pricing: SetPricing = previewSetPricing): number {
  return pricing.base + (configuration.style.filler === 'none' ? 0 : diceTypes.length * pricing.fillerPerDie[configuration.style.filler]);
}
export function describeSet(configuration: SetConfiguration): string {
  const { bodyColor, numeralFont, numeralColor, filler } = configuration.style;
  return [bodyColors.find(item => item.id === bodyColor)?.name, numeralFonts.find(item => item.id === numeralFont)?.name,
    numeralColors.find(item => item.id === numeralColor)?.name, fillers.find(item => item.id === filler)?.name,
    ...diceTypes.filter(diceType => getDiceShapes(diceType).length > 1).map(diceType => diceType.toUpperCase() + ': ' + getDiceShapes(diceType).find(shape => shape.id === configuration.forms[diceType])?.name)].join(' · ');
}
export const formatSetPrice = (kopecks: number, minimum = false) => (minimum ? "от " : "") + new Intl.NumberFormat('ru-RU', { style: 'currency', currency: 'RUB', maximumFractionDigits: 0 }).format(kopecks / 100);
export type ReadyMadeSet = Readonly<{ id: string; title: string; config: Readonly<{ schemaVersion: typeof SET_CONFIGURATION_VERSION; forms: Readonly<DiceForms>; style: Readonly<SetStyle> }>; stockQuantity: number | null; priceKopecks: number; dice: readonly DiceType[]; photo: (typeof launchSets)[number]['photo'] }>;

/** The 3D configuration is a visual reference, not the maker's recipe. */
export const readyMadeSets: readonly ReadyMadeSet[] = launchSets.map(set => ({
  id: set.id,
  title: set.title,
  priceKopecks: set.priceKopecks,
  dice: diceTypes.filter(type => set.hasPercentile || type !== 'd%'),
  stockQuantity: null,
  photo: set.photo,
  config: Object.freeze({
    schemaVersion: SET_CONFIGURATION_VERSION,
    forms: Object.freeze({ ...originalSetForms }),
    style: Object.freeze({ material: 'resin', bodyColor: set.id === 'red-white' || set.id === 'red-green' ? set.id : set.accent, numeralFont: 'nova-flat', numeralColor: 'gold', filler: 'none' } as const),
  }),
}));

export function getReadyMadeSetAvailability(readyMadeSet: ReadyMadeSet): 'available' | 'unavailable' | 'unknown' {
  return readyMadeSet.stockQuantity === null ? 'unknown' : readyMadeSet.stockQuantity > 0 ? 'available' : 'unavailable';
}
export function findReadySet(configuration: SetConfiguration, products: readonly ReadyMadeSet[] = readyMadeSets): ReadyMadeSet | undefined {
  return products.find(product => getReadyMadeSetAvailability(product) === 'available' && sameSet(product.config, configuration));
}
