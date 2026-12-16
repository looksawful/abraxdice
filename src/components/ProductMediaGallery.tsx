'use client';

import { useMemo, useState, type CSSProperties, type ReactNode } from 'react';
import { PlayIcon as Play } from '@heroicons/react/24/outline';
import Lightbox, { ImageSlide, isImageSlide } from 'yet-another-react-lightbox';
import 'yet-another-react-lightbox/styles.css';
import { productCopy, lightboxLabels } from '@/content/shop';
import { launchPackagingPhoto } from '@/content/launchSets';
import type { DiceType } from '@/lib/catalog';
import { bodyColors, type ReadyMadeSet } from '@/lib/setPrototype';
import { dieRepresentation, mediaForSet, mediaUrl } from '@/lib/catalogMedia';
import PrototypeDie from './PrototypeDie';
import SampleImage from './SampleImage';
import { diePhotoSource, hasDiePhotoCutout, type DiePhotoBackground } from '@/lib/diePhotoBackground';
import DiePhotoBackgrounds from './DiePhotoBackgrounds';
import photoStyles from './DiePhotoBackgrounds.module.css';
import styles from './ProductMediaGallery.module.css';

// Keep the interactive form inspector out of the product layout for now.
const showDiceInSet = false;

export default function ProductMediaGallery({ product, children }: { product: ReadyMadeSet; children: ReactNode }) {
  const setMedia = useMemo(() => mediaForSet(product), [product]);
  const setPhotos = useMemo(() => {
    const [cover, ...other] = setMedia.photos.map(({ asset }) => asset);
    const packaging = { ...launchPackagingPhoto, alt: launchPackagingPhoto.title };
    const closeups = product.dice.flatMap(die => mediaForSet(product, die).photos)
      .filter(item => item.relation.kind === 'verified-set').map(({ asset }) => asset);
    const photos = [...(cover ? [cover] : []), packaging, ...other, ...closeups];
    return Array.from(new Map(photos.map(photo => [photo.id, photo])).values());
  }, [product, setMedia]);
  const [selectedSetPhoto, setSelectedSetPhoto] = useState<string | null>(null);
  const [scope, setScope] = useState<DiceType | null>(null);
  const [background, setBackground] = useState<DiePhotoBackground>('original');
  const [failedCutouts, setFailedCutouts] = useState<readonly string[]>([]);
  const resolvePhoto = (src: string) => diePhotoSource(src, failedCutouts.includes(src) ? 'original' : background);
  const failCutout = (src: string) => setFailedCutouts(previous => previous.includes(src) ? previous : [...previous, src]);
  const [selected, setSelected] = useState<string | null>(null);
  const [showAll, setShowAll] = useState(false);
  const [zoom, setZoom] = useState<'set' | 'die' | 'references' | null>(null);
  const [unavailable, setUnavailable] = useState<readonly string[]>([]);
  const markUnavailable = (id: string) => setUnavailable(previous => previous.includes(id) ? previous : [...previous, id]);
  const representations = useMemo(() => product.dice.map(diceType => dieRepresentation(diceType, product.config)), [product]);
  const representation = representations.find(preview => preview.diceType === scope);
  const related = scope ? mediaForSet(product, scope) : null;
  const diePhotos = (related?.photos ?? []).filter(item => item.relation.kind === 'verified-set');
  const examples = [...(related?.photos ?? []), ...(related?.videos ?? [])].filter(item => item.relation.kind !== 'verified-set');
  const groups = [
    { id: 'die' as const, items: diePhotos, title: 'Фото ' + scope?.toUpperCase() + ' из этого набора', hint: 'Кубик из этого набора. Фон можно сменить, чтобы рассмотреть грани.' },
    { id: 'references' as const, items: examples, title: productCopy.shapeExamples + ' ' + scope?.toUpperCase(), hint: productCopy.examplesHint },
  ];
  const setPhoto = setPhotos.find(photo => photo.id === selectedSetPhoto) ?? setPhotos[0];
  const photoStyle = setPhoto ? { '--gallery-photo-ratio': setPhoto.width / setPhoto.height } as CSSProperties : undefined;
  const zoomPhotos = zoom === 'set' ? setPhotos : (zoom === 'die' ? diePhotos :
    related?.photos.filter(item => item.relation.kind !== 'verified-set') ?? []).map(({ asset }) => asset);
  const lightboxPhotos = zoomPhotos.filter(asset => !unavailable.includes(asset.id));
  const lightboxIndex = Math.max(0, lightboxPhotos.findIndex(asset => asset.id === (zoom === 'set' ? setPhoto?.id : selected)));
  const selectScope = (diceType: DiceType | null) => {
    setScope(diceType);
    setSelected(null);
    setShowAll(false);
    setZoom(null);
  };

  return <>
    <div className={'product-detail-gallery ' + styles.gallery} data-media-relation="verified-set">
      <div className={'product-detail-main ' + styles.stage} data-view="photo" style={photoStyle} data-media-id={setPhoto?.id}>
        {setPhoto && !unavailable.includes(setPhoto.id) ? <button className="product-detail-photo-trigger" type="button"
          onClick={() => setZoom('set')} aria-label={productCopy.zoomPrefix + setPhoto.alt}>
          <SampleImage src={mediaUrl(setPhoto.src)} alt={setPhoto.alt} width={setPhoto.width}
            height={setPhoto.height} onUnavailable={() => markUnavailable(setPhoto.id)} />
        </button> : <p className={styles.missingModel} role="status">{productCopy.setPhotoUnavailable}</p>}
      </div>
      <div className={'product-detail-thumbs ' + styles.setThumbs} role="group" aria-label="Фотографии набора">
        {setPhotos.map((photo) => <button key={photo.id} type="button" data-media-id={photo.id}
          aria-label={photo.alt} aria-pressed={setPhoto?.id === photo.id} disabled={unavailable.includes(photo.id)}
          onClick={() => setSelectedSetPhoto(photo.id)}>
          <SampleImage src={mediaUrl(photo.src)} alt="" width={48} height={48}
            loading="lazy" onUnavailable={() => markUnavailable(photo.id)} />
        </button>)}
      </div>
    </div>

    {children}

    {showDiceInSet && <section className={'product-detail-examples ' + styles.diceSection} aria-labelledby="product-dice-title">
      <h2 id="product-dice-title">{productCopy.diceInSet}</h2>
      <p className={styles.caption}>{productCopy.diceMediaHint}</p>
      <div className={styles.diceGrid} role="group" aria-label={productCopy.diceInSet}>
        {representations.map(preview => <button key={preview.diceType} type="button" data-dice-type={preview.diceType}
          aria-pressed={scope === preview.diceType} aria-controls="product-die-preview"
          aria-label={productCopy.inspectDie + ' ' + preview.diceType.toUpperCase() + ' · ' + preview.shapeName}
          onClick={() => selectScope(preview.diceType)}>
          {preview.kind === 'model' ? <img src={mediaUrl(preview.poster)} width={96} height={96} alt="" loading="lazy" /> :
            <span className={styles.missingPreview} aria-hidden="true">—</span>}
          <span>{preview.diceType.toUpperCase()}</span>
        </button>)}
      </div>

      <div id="product-die-preview">
        {scope && representation && <div className={styles.diePreview}>
          <div className={styles.diceHeading}>
            <h3>{scope.toUpperCase()} · {representation.shapeName}</h3>
            <button type="button" className="text-action" onClick={() => selectScope(null)}>{productCopy.closePreview}</button>
          </div>
          <p className={styles.caption} data-media-relation="render">{productCopy.modelSketch}{productCopy.modelApproximation}
            {representation.engraving === 'shape-only' && ' · ' + productCopy.shapeOnlyModel}
            {representation.posterFidelity === 'approximation' && ' · ' + productCopy.approximatePoster}</p>
          <div className={'product-detail-main ' + styles.stage}>
            {representation.kind === 'model' ? <PrototypeDie key={representation.modelId} model={representation.modelId}
              color={bodyColors.find(color => color.id === product.config.style.bodyColor)!.preview}
              bodyColor={product.config.style.bodyColor} clear={product.config.style.bodyColor === 'clear'} ink={product.config.style.numeralColor}
              filler={product.config.style.filler} fallback={mediaUrl(representation.poster)}
              label={scope.toUpperCase() + ' · ' + representation.shapeName} /> : <p className={styles.missingModel}>{productCopy.modelUnavailable}</p>}
          </div>

          {groups.filter(group => group.items.length > 0).map(group => {
            const active = group.items.find(item => item.asset.id === selected && !unavailable.includes(item.asset.id))
              ?? group.items.find(item => !unavailable.includes(item.asset.id));
            const activePhotograph = active?.asset.kind === 'photo' ? resolvePhoto(active.asset.src) : null;
            const visible = group.id === 'references' && !showAll ? group.items.slice(0, 4) : group.items;
            return <details className={styles.references} key={scope + group.id} data-media-group={group.id} open={group.id === 'die'}>
            <summary>{group.title}</summary>
            <p className={styles.caption}>{group.hint}</p>
            {active && <>
              {group.id === 'references' && <p className={styles.caption} data-media-relation={active.relation.kind}>{active.series.title}</p>}
              {active.asset.kind === 'photo' && hasDiePhotoCutout(active.asset.src) && !failedCutouts.includes(active.asset.src) &&
                <DiePhotoBackgrounds value={background} onChange={setBackground} />}
              <div className={styles.referenceStage}>
                {active.asset.kind === 'photo' ? <button className="product-detail-photo-trigger" type="button"
                  onClick={() => { setSelected(active.asset.id); setZoom(group.id); }} aria-label={productCopy.zoomPrefix + active.asset.alt}>
                  <SampleImage src={mediaUrl(activePhotograph!.src)} alt={active.asset.alt} width={active.asset.width} height={active.asset.height}
                    className={photoStyles.photo} data-photo-background={activePhotograph!.background}
                    loading="lazy" onUnavailable={() => activePhotograph!.background === 'original'
                      ? markUnavailable(active.asset.id) : failCutout(active.asset.src)} />
                </button> : <video key={active.asset.id} data-sample-video={active.asset.id}
                  src={mediaUrl(active.asset.src)} poster={mediaUrl(active.asset.poster)} controls playsInline preload="metadata"
                  aria-label={active.asset.alt} onError={() => markUnavailable(active.asset.id)}>{productCopy.videoUnavailable}</video>}
              </div>
            </>}
            {!active && <p role="status">{productCopy.localMediaUnavailable}</p>}
            {group.items.length > 1 && <div className={'product-detail-thumbs ' + styles.mediaStrip} role="group" aria-label={group.title}>
              {visible.map(({ asset, series }, index) => <button key={asset.id} type="button" data-media-id={asset.id}
                disabled={unavailable.includes(asset.id)} aria-pressed={active?.asset.id === asset.id}
                aria-label={(asset.kind === 'photo' ? productCopy.photoPrefix : productCopy.videoPrefix) + (index + 1) + ': ' + series.title}
                onClick={() => setSelected(asset.id)}>
                <SampleImage src={mediaUrl(asset.kind === 'photo' ? asset.src : asset.poster)} alt="" width={80} height={80} loading="lazy"
                  onUnavailable={asset.kind === 'photo' ? () => markUnavailable(asset.id) : undefined} />
                {asset.kind === 'video' && <Play className="icon" aria-hidden="true" />}
              </button>)}
            </div>}
            {group.id === 'references' && examples.length > 4 && <button className="text-action" type="button" aria-expanded={showAll}
              onClick={() => { setShowAll(!showAll); if (showAll) setSelected(null); }}>
              {showAll ? productCopy.fewerExamples : productCopy.allExamples + ' (' + examples.length + ')'}
            </button>}
          </details>; })}
        </div>}
      </div>
    </section>}

    <Lightbox open={zoom !== null && lightboxPhotos.length > 0} close={() => setZoom(null)} index={lightboxIndex}
      slides={lightboxPhotos.map(asset => ({ src: mediaUrl(resolvePhoto(asset.src).src), alt: asset.alt, width: asset.width, height: asset.height }))}
      render={{ slide: ({ slide, offset, rect }) => {
        if (background === 'original' || !isImageSlide(slide) || !slide.src.includes('/dice-cutouts/')) return undefined;
        return <ImageSlide slide={slide} offset={offset} rect={rect} imageProps={{ className: photoStyles[background] }} />;
      } }}
      carousel={{ finite: true }} labels={lightboxLabels} />
  </>;
}
