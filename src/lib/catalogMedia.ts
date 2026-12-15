import { launchSetHoverPhotos, type LaunchSetHoverPhoto } from '../content/launchSets.ts';
import {
  launchDieSampleMedia, sampleMedia, sampleSeries, type AttributeEvidence, type SampleId, type SampleMedia, type SampleSeries, type SamplePhoto, type SampleVideo,
} from '../content/diceSamples.ts';
import {
  availableBodyColors, availableFillers, bodyColors, createSetDraft, diceTypes, fillerPreviewImage,
  fillerReferences, fillers, getDiceShapes, getEngravedSetModel, getShapeModel, materials, modelThumbnail, setModelPath,
  numeralColors, numeralFonts, readyMadeSets, type BodyColor, type Dice, type Filler, type Material,
  type NumeralColor, type NumeralFont, type ReadyMadeSet, type SetConfiguration, type SetStyle, type DiceShape,
} from './setPrototype.ts';
import type { DiceType } from './catalog.ts';

/** An evidence link is never a claim of stock, a price, or an exact product identity. */
export type CatalogFacet =
  | { kind: 'dieType'; id: DiceType }
  | { kind: 'shape'; die: Dice }
  | { kind: 'material'; id: Material }
  | { kind: 'bodyColor'; id: BodyColor }
  | { kind: 'numeralFont'; id: NumeralFont }
  | { kind: 'numeralColor'; id: NumeralColor }
  | { kind: 'filler'; id: Filler };

type EvidenceMatch = 'observed' | 'reported' | 'possible';
type DiceSubject = Extract<SampleMedia['subject'], { kind: 'dice' }>;
type DiceSampleMedia = SampleMedia & { subject: DiceSubject };
type LinkedSample = Readonly<{ asset: DiceSampleMedia; sampleId: SampleId; series: SampleSeries }>;
export type EvidenceMedia = LinkedSample & Readonly<{ evidence: EvidenceMatch }>;

const diceSampleMedia: readonly LinkedSample[] = [...sampleMedia, ...launchDieSampleMedia].flatMap(asset => {
  if (asset.subject.kind !== 'dice') return [];
  const subject = asset.subject;
  return [{ asset: { ...asset, subject }, sampleId: subject.sampleId, series: sampleSeries[subject.sampleId] }];
});

function evidenceForValue<T>(fact: AttributeEvidence<T>, value: T): EvidenceMatch | null {
  if (fact.status === 'unknown') return null;
  if (fact.status === 'possible') return fact.candidates.includes(value) ? 'possible' : null;
  return fact.value === value ? fact.status : null;
}

function facetEvidence(item: LinkedSample, facet: CatalogFacet): EvidenceMatch | null {
  const { style } = item.series;
  switch (facet.kind) {
    case 'dieType': return item.asset.subject.dice.some(die => die.diceType === facet.id) ? 'observed' : null;
    case 'shape': return item.asset.subject.dice.some(die => die.diceType === facet.die.diceType && die.shape === facet.die.shape) ? 'observed' : null;
    case 'material': return evidenceForValue(style.material, facet.id);
    case 'bodyColor': return evidenceForValue(style.bodyColor, facet.id);
    case 'numeralFont': return evidenceForValue(style.numeralFont, facet.id);
    case 'numeralColor': return evidenceForValue(style.numeralColor, facet.id);
    case 'filler': return evidenceForValue(style.filler, facet.id);
  }
}

/** Return real media whose foreground subject provides evidence for one catalog option. */
export function mediaForFacet(facet: CatalogFacet): readonly EvidenceMedia[] {
  return diceSampleMedia.flatMap(item => {
    const evidence = facetEvidence(item, facet);
    return evidence ? [{ ...item, evidence }] : [];
  });
}

export function mediaForDieType(diceType: DiceType): readonly EvidenceMedia[] {
  return mediaForFacet({ kind: 'dieType', id: diceType });
}

/** A geometry/font link, not a reproduction of the photographed material or color. */
export function modelLinksForMedia(mediaId: string) {
  const item = diceSampleMedia.find(({ asset }) => asset.id === mediaId);
  if (!item) return [];
  const fact = item.series.style.numeralFont;
  if (fact.status === 'unknown') return [];
  const fonts = fact.status === 'possible' ? fact.candidates : [fact.value];
  return item.asset.subject.dice.flatMap(die => fonts.map(font => {
    const modelId = getEngravedSetModel(die.diceType, die.shape, font);
    return { die, font, evidence: fact.status, modelId,
      modelSrc: modelId ? setModelPath(modelId) : null,
      numeralAtlas: '/numerals/' + font + '.webp' };
  }));
}

/** All paths in the catalog are root-relative, independent of deployment base path. */
export const mediaUrl = (src: string): string => (process.env.NEXT_PUBLIC_BASE_PATH || '') + src;

/** Never mix single dice and groups across the launch catalog. */
export function selectSetHoverPhotos(
  sets: readonly Pick<ReadyMadeSet, 'id'>[],
  photos: readonly LaunchSetHoverPhoto[],
): readonly LaunchSetHoverPhoto[] {
  for (const format of ['single', 'group'] as const) {
    const matches = sets.flatMap(set => {
      const photo = photos.find(photo => photo.setId === set.id && photo.format === format);
      return photo ? [photo] : [];
    });
    if (matches.length === sets.length && new Set(matches.map(photo => photo.src)).size === sets.length) return matches;
  }
  return [];
}

const setHoverPhotos = selectSetHoverPhotos(readyMadeSets, launchSetHoverPhotos);
export const hoverPhotoForSet = (setId: string) => setHoverPhotos.find(photo => photo.setId === setId);

type StyleField = keyof SetStyle;
type Comparison = 'matching' | 'different' | 'possible' | 'unknown';
function compareAttribute<T>(fact: AttributeEvidence<T>, value: T): Comparison {
  if (fact.status === 'unknown') return 'unknown';
  if (fact.status === 'possible') return fact.candidates.includes(value) ? 'possible' : 'unknown';
  return fact.value === value ? 'matching' : 'different';
}
function compareStyle(style: SetStyle, observed: SampleSeries['style']) {
  const fields: readonly (readonly [StyleField, Comparison])[] = [
    ['material', compareAttribute(observed.material, style.material)],
    ['bodyColor', compareAttribute(observed.bodyColor, style.bodyColor)],
    ['numeralFont', compareAttribute(observed.numeralFont, style.numeralFont)],
    ['numeralColor', compareAttribute(observed.numeralColor, style.numeralColor)],
    ['filler', compareAttribute(observed.filler, style.filler)],
  ];
  const fieldsWith = (comparison: Comparison) => fields.filter(([, result]) => result === comparison).map(([field]) => field);
  return { matching: fieldsWith('matching'), different: fieldsWith('different'), possible: fieldsWith('possible'), unknown: fieldsWith('unknown') };
}
export type SetMediaRelation = Readonly<ReturnType<typeof compareStyle> & {
  kind: 'verified-set' | 'style-reference' | 'shape-reference';
}>;

type MediaTarget = ReadyMadeSet | SetConfiguration;
const targetConfiguration = (target: MediaTarget) => 'config' in target ? target.config : target;

function relationForSet(target: MediaTarget, sample: SampleSeries, inDieScope: boolean): SetMediaRelation | null {
  const comparison = compareStyle(targetConfiguration(target).style, sample.style);
  if ('id' in target && sample.identity.kind === 'verified-set' && sample.identity.setId === target.id && !comparison.different.length) {
    return { kind: 'verified-set', ...comparison };
  }
  if (comparison.matching.includes('bodyColor') || comparison.possible.includes('bodyColor')) {
    return { kind: 'style-reference', ...comparison };
  }
  // Other colors may illustrate a specific physical form, but never the whole product.
  return inDieScope ? { kind: 'shape-reference', ...comparison } : null;
}
function score(relation: SetMediaRelation): number {
  return (relation.kind === 'verified-set' ? 1000 : relation.kind === 'style-reference' ? 300 : 0)
    + (relation.matching.includes('bodyColor') ? 80 : 0)
    + relation.matching.length * 12 + relation.possible.length * 2 - relation.different.length * 3;
}

export type RelatedMedia = LinkedSample & Readonly<{ relation: SetMediaRelation }>;
type LaunchPhoto = Omit<SamplePhoto, 'subject'> & { subject: { kind: 'ready-set'; setId: string } };
type ReferencePhoto = RelatedMedia & { asset: SamplePhoto & { subject: DiceSubject } };
export type RelatedPhoto = ReferencePhoto
  | { asset: LaunchPhoto; relation: SetMediaRelation & { kind: 'verified-set' } };
export type RelatedVideo = RelatedMedia & { asset: SampleVideo & { subject: DiceSubject } };
export type SetMedia = Readonly<{ photos: readonly RelatedPhoto[]; videos: readonly RelatedVideo[] }>;

function sortedMedia(related: RelatedMedia[], dieScope: boolean): RelatedMedia[] {
  const rank = (entry: RelatedMedia) =>
    score(entry.relation) + (entry.asset.subject.view === (dieScope ? 'detail' : 'group') ? 8 : 0);
  return related.sort((a, b) => rank(b) - rank(a) || a.asset.id.localeCompare(b.asset.id));
}

/** Evidence for a card, or specifically for one die within that card.
 * Set-level references share its body color (possibly); die-level references must show its exact
 * shape and number of faces. They may be another color when there is no matching physical sample.
 */
export function mediaForSet(target: MediaTarget, diceType: DiceType): Readonly<{ photos: readonly ReferencePhoto[]; videos: readonly RelatedVideo[] }>;
export function mediaForSet(target: MediaTarget): SetMedia;
export function mediaForSet(target: MediaTarget, diceType?: DiceType): SetMedia {
  const configuration = targetConfiguration(target);
  if (!diceType && 'id' in target) {
    const { photo, id, title } = target;
    return { photos: [{
      asset: { id: 'launch-' + id, kind: 'photo', src: photo.src, width: photo.width, height: photo.height,
        alt: title + ' набор кубиков ABRAX', source: { kind: 'client-telegram', names: [photo.source.name], sha256: photo.source.sha256 },
        subject: { kind: 'ready-set', setId: id } },
      relation: { kind: 'verified-set', matching: [], different: [], possible: [], unknown: [] },
    }], videos: [] };
  }
  if (diceType && 'id' in target && !target.dice.includes(diceType)) return { photos: [], videos: [] };
  const related = diceSampleMedia.flatMap(item => {
    // A close-up of a different catalogue set is not part of this product gallery.
    if ('id' in target && item.series.identity.kind === 'verified-set' && item.series.identity.setId !== target.id) return [];
    if (diceType && !item.asset.subject.dice.some(die =>
      die.diceType === diceType && die.shape === configuration.forms[diceType])) return [];
    const relation = relationForSet(target, item.series, diceType !== undefined);
    return relation ? [{ ...item, relation }] : [];
  });
  const sorted = sortedMedia(related, diceType !== undefined);
  return {
    photos: sorted.filter((item): item is ReferencePhoto => item.asset.kind === 'photo'),
    videos: sorted.filter((item): item is RelatedVideo => item.asset.kind === 'video'),
  };
}

export function relatedSetCards(sampleId: SampleId, products: readonly ReadyMadeSet[] = readyMadeSets) {
  const sample = sampleSeries[sampleId];
  return products.flatMap(product => {
    const relation = relationForSet(product, sample, false);
    return relation ? [{ product, relation }] : [];
  }).sort((a, b) => score(b.relation) - score(a.relation));
}

/** Inverse links for the archive, including context-only packaging photographs. */
export function cardsForMedia(mediaId: string) {
  const asset = sampleMedia.find(item => item.id === mediaId) ?? launchDieSampleMedia.find(item => item.id === mediaId);
  if (!asset) return [];
  if (asset.subject.kind === 'dice') {
    const { sampleId } = asset.subject;
    return relatedSetCards(sampleId).map(item => ({ ...item, sampleId, context: 'dice' as const }));
  }
  const links = asset.subject.contextSampleIds.flatMap(sampleId =>
    relatedSetCards(sampleId).map(item => ({ ...item, sampleId, context: 'packaging' as const })));
  return links.filter((item, index) => links.findIndex(link => link.product.id === item.product.id) === index);
}

type DiePresentationBase = Readonly<{ diceType: DiceType; shape: DiceShape; shapeName: string; numeralAtlas: string }>;
export type DieRepresentation = DiePresentationBase & (
  | Readonly<{ kind: 'model'; modelId: string; modelSrc: string; poster: string;
      engraving: 'exact' | 'shape-only'; posterFidelity: 'configuration-colors' | 'approximation' }>
  | Readonly<{ kind: 'missing'; modelId: null; modelSrc: null; poster: null;
      engraving: 'missing'; posterFidelity: 'unavailable' }>
);

/** Existing authored geometry and legacy static renders are not photographs.
 * Missing font engravings are explicitly shape-only; white/black ink, neutral and retired
 * colors, and filled casts don't have a faithful legacy poster even if the runtime can render them.
 */
export function dieRepresentation(diceType: DiceType, configuration: SetConfiguration): DieRepresentation {
  const shape = configuration.forms[diceType];
  const { bodyColor, numeralFont, numeralColor, filler } = configuration.style;
  const base = { diceType, shape, shapeName: getDiceShapes(diceType).find(option => option.id === shape)!.name,
    numeralAtlas: '/numerals/' + numeralFont + '.webp' };
  const model = getEngravedSetModel(diceType, shape, numeralFont);
  const modelId = model ?? getShapeModel(diceType, shape);
  if (!modelId) return { ...base, kind: 'missing', modelId: null, modelSrc: null, poster: null, engraving: 'missing', posterFidelity: 'unavailable' };
  const exactPoster = !!model && ['black', 'green', 'red', 'blue', 'purple', 'amber'].includes(bodyColor)
    && (numeralColor === 'gold' || numeralColor === 'silver') && filler === 'none';
  return {
    ...base, kind: 'model', modelId, modelSrc: setModelPath(modelId), poster: modelThumbnail(modelId, bodyColor, numeralColor),
    engraving: model ? 'exact' : 'shape-only',
    posterFidelity: exactPoster ? 'configuration-colors' : 'approximation',
  };
}

export type OptionPreview =
  | { kind: 'swatch'; color: string }
  | { kind: 'render'; src: string }
  | { kind: 'glyph'; src: string }
  | { kind: 'illustration'; src: string; supplierReference?: string }
  | { kind: 'unavailable' };
type OptionDefinition = Readonly<{
  facet: CatalogFacet; title: string; orderAvailability: 'available' | 'retained';
  preview: OptionPreview; modelIds: readonly string[];
}>;
export type CatalogOptionMedia = OptionDefinition & Readonly<{ realMedia: readonly EvidenceMedia[] }>;

const availability = (isAvailable: boolean) => isAvailable ? 'available' as const : 'retained' as const;
const allShapeModels = (die: Dice, font?: NumeralFont) =>
  (font ? [font] : numeralFonts.map(item => item.id)).flatMap(fontId => {
    const model = getEngravedSetModel(die.diceType, die.shape, fontId);
    return model ? [model] : [];
  });
const allShapes = diceTypes.flatMap(diceType => getDiceShapes(diceType).map(option => ({
  die: { diceType, shape: option.id } as Dice, option,
})));

/** One data view of every current and retained option, with real evidence and a separately
 * labelled existing preview. It derives from the constructor's vocabularies, not another taxonomy.
 */
export function catalogOptionsWithMedia(): readonly CatalogOptionMedia[] {
  const draft = createSetDraft();
  const shapePreview = (die: Dice): OptionPreview => {
    const preview = dieRepresentation(die.diceType, { ...draft, forms: { ...draft.forms, [die.diceType]: die.shape } });
    return preview.kind === 'model' ? { kind: 'render', src: preview.poster } : { kind: 'unavailable' };
  };
  const options: OptionDefinition[] = [
    ...diceTypes.map(diceType => ({
      facet: { kind: 'dieType', id: diceType } as const,
      title: diceType.toUpperCase(), orderAvailability: availability(getDiceShapes(diceType).some(shape => shape.orderAvailability === 'available')),
      preview: shapePreview({ diceType, shape: draft.forms[diceType] } as Dice),
      modelIds: allShapes.filter(({ die }) => die.diceType === diceType).flatMap(({ die }) => allShapeModels(die)),
    })),
    ...allShapes.map(({ die, option }) => ({
      facet: { kind: 'shape', die } as const,
      title: die.diceType.toUpperCase() + ' · ' + option.name,
      orderAvailability: availability(option.orderAvailability === 'available'), preview: shapePreview(die),
      modelIds: allShapeModels(die),
    })),
    ...materials.map(material => ({
      facet: { kind: 'material', id: material.id } as const,
      title: material.name, orderAvailability: availability(material.orderAvailability === 'available'),
      preview: shapePreview({ diceType: 'd20', shape: draft.forms.d20 }), modelIds: [],
    })),
    ...bodyColors.map(color => ({
      facet: { kind: 'bodyColor', id: color.id } as const,
      title: color.name, orderAvailability: availability(availableBodyColors.some(option => option.id === color.id)),
      preview: { kind: 'swatch', color: color.swatch } as const, modelIds: [],
    })),
    ...numeralFonts.map(font => ({
      facet: { kind: 'numeralFont', id: font.id } as const,
      title: font.name, orderAvailability: 'available' as const,
      preview: { kind: 'glyph', src: '/numerals/' + font.id + '.webp' } as const,
      modelIds: allShapes.flatMap(({ die }) => allShapeModels(die, font.id)),
    })),
    ...numeralColors.map(color => ({
      facet: { kind: 'numeralColor', id: color.id } as const,
      title: color.name, orderAvailability: 'available' as const,
      preview: { kind: 'swatch', color: color.paint } as const, modelIds: [],
    })),
    ...fillers.map(filler => ({
      facet: { kind: 'filler', id: filler.id } as const,
      title: filler.name, orderAvailability: availability(availableFillers.some(option => option.id === filler.id)),
      preview: { kind: 'illustration', src: fillerPreviewImage(filler.id), supplierReference: fillerReferences[filler.id] } as const,
      modelIds: [],
    })),
  ];
  return options.map(option => ({ ...option, realMedia: mediaForFacet(option.facet) }));
}


/** Counts, not a duplicated list of thousands of configurations. */
export function catalogVariationSummary() {
  const countShapes = (orderable: boolean) => diceTypes.reduce((count, diceType) =>
    count * getDiceShapes(diceType).filter(shape => !orderable || shape.orderAvailability === 'available').length, 1);
  const numeralOptions = numeralFonts.length * numeralColors.length;
  return {
    orderableConfigurations: materials.filter(item => item.orderAvailability === 'available').length
      * availableBodyColors.length * availableFillers.length * numeralOptions * countShapes(true),
    allStoredConfigurations: materials.length * bodyColors.length * fillers.length * numeralOptions * countShapes(false),
    shapeFontCombinations: allShapes.length * numeralFonts.length,
    authoredEngravings: allShapes.reduce((count, { die }) => count + allShapeModels(die).length, 0),
  };
}
