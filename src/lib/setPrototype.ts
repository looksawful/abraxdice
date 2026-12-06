import { diceTypes, type DiceType } from './catalog.ts';

// Physical choices and provisional on-screen optics share stable IDs.
// Only these colors are currently offered. Preserve retired IDs for saved configurations.
export const availableBodyColors = [
  { id: 'black', name: 'Чёрный', swatch: '#000000', preview: '#333438', shell: '#000000', previewSwatch: '#000000', tint: '#55515e', rim: [.78,.87,1], thumbnail: 'black' },
  { id: 'green', name: 'Зелёный', swatch: '#196641', preview: '#186b45', shell: '#196641', previewSwatch: '#1E6542', tint: '#58d096', rim: [.38,1,.66], thumbnail: 'green' },
  { id: 'red', name: 'Красный', swatch: '#a62d35', preview: '#a62d35', shell: '#A62D35', previewSwatch: '#A52F37', tint: '#dc5965', rim: [1,.39,.36], thumbnail: 'red' },
  { id: 'blue', name: 'Синий', swatch: '#215ba8', preview: '#245da9', shell: '#215BA8', previewSwatch: '#205DA6', tint: '#6aa7ed', rim: [.37,.67,1], thumbnail: 'blue' },
  { id: 'purple', name: 'Фиолетовый', swatch: '#70468b', preview: '#70468b', shell: '#70468b', previewSwatch: '#6F488A', tint: '#b18bce', rim: [.68,.4,1], thumbnail: 'purple' },
  { id: 'amber', name: 'Янтарный', swatch: '#c48625', preview: '#c48625', shell: '#c48625', previewSwatch: '#C3862E', tint: '#efbf79', rim: [1,.68,.33], thumbnail: 'amber' },
  { id: 'clear', name: 'Бесцветный', swatch: '#c8ced2', preview: '#d7dfe4', shell: '#c8ced2', previewSwatch: '#C8CED2', tint: '#e5e6e8', rim: [1,1,1], thumbnail: 'black', opaque: true },
] as const;
export const bodyColors = [
  ...availableBodyColors,
  { id: 'water-blue', name: 'Синяя вода', swatch: '#63add9', preview: '#63add9', shell: '#63add9', previewSwatch: '#63add9', tint: '#a1d9fa', rim: [.55,.83,1], thumbnail: 'blue' },
  { id: 'water-turquoise', name: 'Бирюзовая вода', swatch: '#33b9ae', preview: '#33b9ae', shell: '#33b9ae', previewSwatch: '#33b9ae', tint: '#83e7dc', rim: [.35,1,.91], thumbnail: 'green' },
  { id: 'yellow', name: 'Жёлтый', swatch: '#dbbd32', preview: '#dbbd32', shell: '#dbbd32', previewSwatch: '#dbbd32', tint: '#f3e28c', rim: [1,.91,.35], thumbnail: 'amber' },
  { id: 'brown', name: 'Коричневый', swatch: '#754632', preview: '#754632', shell: '#754632', previewSwatch: '#754632', tint: '#ad7854', rim: [1,.59,.37], thumbnail: 'amber' },
  { id: 'warm-red', name: 'Тёплый красный', swatch: '#c5472d', preview: '#c5472d', shell: '#c5472d', previewSwatch: '#c5472d', tint: '#ef8463', rim: [1,.52,.33], thumbnail: 'red' },
] as const;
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
  { id: 'none', name: 'Без наполнителя' }, { id: 'glow', name: 'Бело-фиолетовый люминофор' },
  { id: 'moss', name: 'Ягель' }, { id: 'foil', name: 'Поталь' },
] as const;
export const fillers = [
  ...availableFillers,
  { id: 'glass', name: 'Зеркальная крошка' }, { id: 'glitter', name: 'Глиттер' },
  { id: 'glitter-red', name: 'Красный глиттер' },
  { id: 'glitter-green', name: 'Зелёный глиттер' },
  { id: 'glitter-rainbow', name: 'Радужный глиттер' },
  { id: 'glitter-clear', name: 'Прозрачный глиттер' },
  { id: 'black-streaks', name: 'Чёрные подтёки' }, { id: 'white-streaks', name: 'Белые подтёки' },
  { id: 'stones', name: 'Камни' },
] as const;

export type BodyColor = typeof bodyColors[number]['id'];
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

export type Material = 'resin';
export type ShapeOrderAvailability = 'available' | 'unavailable';
type ShapeOption<Id extends string = string> = Readonly<{ id: Id; name: string; orderAvailability: ShapeOrderAvailability }>;
type FixedShapeDefinition = { shapePolicy: 'fixed'; defaultShape: ShapeOption; additionalShapes: readonly [] };
type ExpandableShapeDefinition = { shapePolicy: 'expandable'; defaultShape: ShapeOption; additionalShapes: readonly ShapeOption[] };
type ShapeDefinition = FixedShapeDefinition | ExpandableShapeDefinition;
export type ShapePolicy = ShapeDefinition['shapePolicy'];

export const diceCatalog = {
  d4: { shapePolicy: 'expandable', defa