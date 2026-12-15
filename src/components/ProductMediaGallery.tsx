'use client';

import { useMemo, useState, type CSSProperties } from 'react';
import Link from 'next/link';
import { Orbit } from 'lucide-react';
import { PlayIcon as Play } from '@heroicons/react/24/outline';
import Lightbox, { ImageSlide, isImageSlide } from 'yet-another-react-lightbox';
import 'yet-another-react-lightbox/styles.css';
import { productCopy, lightboxLabels } from '@/content/shop';
import type { AttributeEvidence } from '@/content/diceSamples';
import type { DiceType } from '@/lib/catalog';
import {
  bodyColors, fillers, materials, numeralColors, numeralFonts, getDiceShapes, type ReadyMadeSet,
} from '@/lib/setPrototype';
import {
  dieRepresentation, mediaForSet, mediaUrl, relatedSetCards, type RelatedPhoto, type RelatedVideo, type SetMedia,
} from '@/lib/catalogMedia';
import PrototypeDie from './PrototypeDie';
import SampleImage from './SampleImage';
import { diePhotoSource, hasDiePhotoCutout, type DiePhotoBackground } from '@/lib/diePhotoBackground';
import DiePhotoBackgrounds from './DiePhotoBackgrounds';
import photoStyles from './DiePhotoBackgrounds.module.css';
import styles from './ProductMediaGallery.module.css';

type Selection =
  | { kind: 'photo'; id: string }
  | { kind: 'video'; id: string }
  | { kind: 'model' };
function initialSelection(media: SetMedia): Selection {
  return media.photos[0] ? { kind: 'photo', id: media.photos[0].asset.id } : { kind: 'model' };
}

function evidenceText<T extends string>(fact: AttributeEvidence<T>, options: readonly { id: T; name: string }[]): string {
  const label = (value: T) => options.find(option => option.id === value)?.name ?? value;
  switch (fact.status) {
    case 'unknown': return productCopy.unknownCharacteristic;
    case 'possible': return productCopy.possibleCharacteristic + fact.candidates.map(label).join(' / ');
    case 'reported': return label(fact.value) + productCopy.reportedCharacteristic;
    case 'observed': return label(fact.value) + productCopy.observedCharacteristic;
  }
}

function ReferenceDetails({ entry, product }: { entry: RelatedPhoto | RelatedVideo; product: ReadyMadeSet }) {
  if (!('series' in entry)) return <p className={styles.caption} data-media-relation="verified-set">{productCopy.verifiedSetMedia}</p>;
  const { asset, series, relation } = entry;
  const { style } = series;
  const facts = [
    [productCopy.material, evidenceText(style.material, materials)],
    [productCopy.color, evidenceText(style.bodyColor, bodyColors)],
    [productCopy.font, evidenceText(style.numeralFont, numeralFonts)],
    [productCopy.ink, evidenceText(style.numeralColor, [...numeralColors, { id: 'unpainted', name: productCopy.unpainted }])],
    [productCopy.filler, evidenceText(style.filler, fillers)],
    [productCopy.diceInFrame, asset.subject.dice.map(die => die.diceType.toUpperCase() + ' · ' +
      getDiceShapes(die.diceType).find(shape => shape.id === die.shape)!.name).join('; ')],
  ];
  const otherCards = relatedSetCards(entry.sampleId).filter(item => item.product.id !== product.id);
  const label = relation.kind === 'shape-reference'
      ? productCopy.shapeReference : productCopy.styleReference;
  return <div className={styles.reference} data-media-relation={relation.kind}>
    <p className={styles.caption}>{label} · {series.title}</p>
    <details className={styles.facts}>
      <summary>{productCopy.sampleCharacteristics}</summary>
      <dl>
        {facts.map(([key, value]) => <div key={key}><dt>{key}</dt><dd>{value}</dd></div>)}
      </dl>
      <p>{series.note}</p>
      {otherCards.length > 0 && <p>{productCopy.relatedConfigurations}{' '}
        {otherCards.map(({ product: related }, index) => <span key={related.id}>
          {index > 0 && ', '}<Link href={'/product?item=' + encodeURIComponent(related.id)}>{related.title}</Link>
        </span>)}</p>}
    </details>
  </div>;
}

export default function ProductMediaGallery({ product }: { product: ReadyMadeSet }) {
  const allMedia = useMemo(() => mediaForSet(product), [product]);
  const [scope, setScope] = useState<DiceType | null>(null);
  const [background, setBackground] = useState<DiePhotoBackground>('original');
  const [failedCutouts, setFailedCutouts] = useState<readonly string[]>([]);
  const resolvePhoto = (src: string) => diePhotoSource(src, failedCutouts.includes(src) ? 'original' : background);
  const failCutout = (src: string) => setFailedCutouts(previous => previous.includes(src) ? previous : [...previous, src]);
  const [selection, setSelection] = useState<Selection>(() => initialSelection(allMedia));
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [unavailable, setUnavailable] = useState<readonly string[]>([]);
  const markUnavailable = (id: string) => setUnavailable(previous => previous.includes(id) ? previous : [...previous, id]);
  const related = useMemo(() => scope ? mediaForSet(product, scope) : allMedia, [product, scope, allMedia]);
  const representations = useMemo(() => product.dice.map(diceType => ({
    preview: dieRepresentation(diceType, product.config), related: mediaForSet(product, diceType),
  })), [product]);
  const modelType = scope ?? 'd20';
  const representation = representations.find(({ preview }) => preview.diceType === modelType)!.preview;
  const activePhoto = selection.kind === 'photo' && !unavailable.includes(selection.id)
    ? related.photos.find(item => item.asset.id === selection.id) : undefined;
  const activeVideo = selection.kind === 'video' && !unavailable.includes(selection.id)
    ? related.videos.find(item => item.asset.id === selection.id) : undefined;
  const activePhotograph = activePhoto ? resolvePhoto(activePhoto.asset.src) : null;
  const activeMedia = activePhoto || activeVideo;
  const showingModel = !activeMedia;
  const lightboxPhotos = related.photos.filter(item => !unavailable.includes(item.asset.id));
  const lightboxIndex = activePhoto ? lightboxPhotos.findIndex(item => item.asset.id === activePhoto.asset.id) : 0;

  const selectScope = (diceType: DiceType | null) => {
    setScope(diceType);
    setSelection(diceType ? { kind: 'model' } : initialSelection(allMedia));
    setLightboxOpen(false);
  };

  const firstPhoto = lightboxPhotos[0];
  const firstVideo = related.videos.find(({ asset }) => !unavailable.includes(asset.id));
  const photoStyle = activePhoto ? { '--gallery-photo-ratio': activePhoto.asset.width / activePhoto.asset.height } as CSSProperties : undefined;
  return <div className="product-detail-gallery">
    <div className={'product-detail-main ' + styles.stage} data-view={activePhoto ? 'photo' : undefined}
      style={photoStyle} data-media-id={activeMedia?.asset.id ?? representation.modelId ?? modelType}>
      {activePhoto && activePhotograph ? <button className="product-detail-photo-trigger" type="button"
        onClick={() => setLightboxOpen(true)} aria-label={productCopy.zoomPrefix + activePhoto.asset.alt}>
        <SampleImage src={mediaUrl(activePhotograph.src)} alt={activePhoto.asset.alt} width={activePhoto.asset.width}
          height={activePhoto.asset.height} className={photoStyles.photo} data-photo-background={activePhotograph.background}
          onUnavailable={() => activePhotograph.background === 'original' ? markUnavailable(activePhoto.asset.id) : failCutout(activePhoto.asset.src)} />
      </button> : activeVideo ? <video key={activeVideo.asset.id} data-sample-video={activeVideo.asset.id}
        className={styles.video} src={mediaUrl(activeVideo.asset.src)} poster={mediaUrl(activeVideo.asset.poster)}
        controls playsInline preload="metadata" aria-label={activeVideo.asset.alt}
        onError={() => markUnavailable(activeVideo.asset.id)}>
        {productCopy.videoUnavailable}
      </video> : representation.kind === 'model' ? <PrototypeDie key={representation.modelId} model={representation.modelId}
        color={bodyColors.find(color => color.id === product.config.style.bodyColor)!.preview}
        clear={product.config.style.bodyColor === 'clear'} ink={product.config.style.numeralColor}
        filler={product.config.style.filler} fallback={mediaUrl(representation.poster)}
        label={modelType.toUpperCase() + ' · ' + representation.shapeName} /> : <p className={styles.missingModel}>{productCopy.modelUnavailable}</p>}
    </div>

    {activeMedia ? <ReferenceDetails key={activeMedia.asset.id} entry={activeMedia} product={product} /> :
      <p className={styles.caption} aria-live="polite" data-media-relation="render">
        {selection.kind !== 'model' && productCopy.localMediaUnavailable + ' · '}
        {representation.kind === 'model' ? productCopy.modelSketch : productCopy.modelUnavailable} {modelType.toUpperCase()} · {representation.shapeName}
        {productCopy.modelApproximation}
        {representation.engraving === 'shape-only' && ' · ' + productCopy.shapeOnlyModel}
        {representation.posterFidelity === 'approximation' && ' · ' + productCopy.approximatePoster}
      </p>}

    {activePhoto && hasDiePhotoCutout(activePhoto.asset.src) && !failedCutouts.includes(activePhoto.asset.src) &&
      <DiePhotoBackgrounds value={background} onChange={setBackground} />}

    <div className={styles.mediaModes} role="group" aria-label={productCopy.mediaModes}>
      {firstPhoto && <button type="button" aria-pressed={Boolean(activePhoto)}
        onClick={() => setSelection({ kind: 'photo', id: firstPhoto.asset.id })}>{productCopy.photosMode}</button>}
      {firstVideo && <button type="button" aria-pressed={Boolean(activeVideo)}
        onClick={() => setSelection({ kind: 'video', id: firstVideo.asset.id })}>{productCopy.videoMode}</button>}
      <button type="button" aria-pressed={showingModel}
        onClick={() => setSelection({ kind: 'model' })}>{productCopy.modelMode}</button>
    </div>

    <div className={'product-detail-thumbs cluster ' + styles.mediaStrip} role="group" aria-label={productCopy.photoView}>
      {related.photos.map(({ asset }, number) => {
        const failed = unavailable.includes(asset.id);
        return <button key={asset.id} type="button" aria-label={productCopy.photoPrefix + (number + 1)}
          aria-pressed={activePhoto?.asset.id === asset.id} disabled={failed}
          title={asset.alt} onClick={() => setSelection({ kind: 'photo', id: asset.id })}>
          {failed ? <span>{number + 1}</span> : <SampleImage src={mediaUrl(asset.src)} alt="" width={80} height={80}
            loading="lazy" onUnavailable={() => markUnavailable(asset.id)} />}
        </button>;
      })}
      {related.videos.map(({ asset }, number) => <button key={asset.id} type="button"
        aria-label={productCopy.videoPrefix + (number + 1)} aria-pressed={activeVideo?.asset.id === asset.id}
        disabled={unavailable.includes(asset.id)} title={asset.alt}
        onClick={() => setSelection({ kind: 'video', id: asset.id })}>
        <SampleImage src={mediaUrl(asset.poster)} alt="" width={80} height={80} loading="lazy" />
        <Play className="icon" aria-hidden="true" /> {productCopy.videoPrefix}{number + 1}
      </button>)}
      <button type="button" aria-pressed={showingModel} onClick={() => setSelection({ kind: 'model' })}>
        <Orbit className="icon" aria-hidden="true" /> {productCopy.modelView}
      </button>
    </div>

    {scope && !related.videos.length && <p className={styles.caption}>{productCopy.noVideoForStyle}</p>}
    <section className={styles.diceSection} aria-label={productCopy.diceInSet}>
      <div className={styles.diceHeading}>
        <h2>{productCopy.diceInSet}</h2>
        <button className={styles.allDice} type="button" aria-pressed={scope === null} onClick={() => selectScope(null)}>
          {productCopy.allDiceMedia}
        </button>
      </div>
      <p className={styles.caption}>{productCopy.diceMediaHint}</p>
      <div className={styles.diceGrid} role="group" aria-label={productCopy.diceInSet}>
        {representations.map(({ preview, related: dieMedia }) => <button
          key={preview.diceType} type="button" data-dice-type={preview.diceType} aria-pressed={scope === preview.diceType}
          title={preview.shapeName}
          aria-label={preview.diceType.toUpperCase() + ' · ' + preview.shapeName + '. ' + dieMedia.photos.length + ' фото, ' + dieMedia.videos.length + ' видео образцов'}
          onClick={() => selectScope(preview.diceType)}>
          {preview.kind === 'model' ? <img src={mediaUrl(preview.poster)} width={96} height={96} alt="" loading="lazy" /> :
            <span className={styles.missingPreview} aria-hidden="true">—</span>}
          <span>{preview.diceType.toUpperCase()}</span>
        </button>)}
      </div>
    </section>

    <Lightbox open={lightboxOpen && lightboxPhotos.length > 0} close={() => setLightboxOpen(false)}
      index={Math.max(0, lightboxIndex)}
      slides={lightboxPhotos.map(({ asset }) => ({ src: mediaUrl(resolvePhoto(asset.src).src), alt: asset.alt, width: asset.width, height: asset.height }))}
      render={{ slide: ({ slide, offset, rect }) => {
        if (background === 'original' || !isImageSlide(slide) || !slide.src.includes('/dice-cutouts/')) return undefined;
        return <ImageSlide slide={slide} offset={offset} rect={rect} imageProps={{ className: photoStyles[background] }} />;
      } }}
      carousel={{ finite: true }} labels={lightboxLabels} />
  </div>;
}
