'use client';
import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { PlayIcon as Play, XMarkIcon } from '@heroicons/react/24/outline';
import { lightboxLabels, productCopy } from '@/content/shop';
import type { DiceType } from '@/lib/catalog';
import { readyMadeSets, type SetConfiguration } from '@/lib/setPrototype';
import { dieRepresentation, mediaForSet, mediaUrl } from '@/lib/catalogMedia';
import { diePhotoSource, hasDiePhotoCutout } from '@/lib/diePhotoBackground';
import { updateReelEdges } from '@/lib/reelEdges';
import SampleImage from './SampleImage';
import styles from './InspectorMedia.module.css';

export default function InspectorMedia({ configuration, diceType, description, heading, actions, layout = 'reel' }: {
  configuration: SetConfiguration; diceType: DiceType; description: string; heading?: string; actions?: ReactNode; layout?: 'reel' | 'photo-reel';
}) {
  const media = mediaForSet(configuration, diceType);
  const published = ({ asset }: { asset: { src: string } }) => !asset.src.startsWith("/photos/about-review/");
  const photos = layout === "photo-reel" ? media.photos.filter(published) : media.photos;
  const videos = layout === "photo-reel" ? media.videos.filter(published) : media.videos;
  // The storefront shows a brief editorial selection; the constructor retains its full reference reel.
  const first = photos[0];
  const white = photos.find(({ asset, relation }) =>
    relation.kind === first?.relation.kind && asset.subject.view === 'detail' && hasDiePhotoCutout(asset.src));
  const angles = [...new Map([first, white, ...photos.filter(({ series }) => series === (white ?? first)?.series)]
    .flatMap(item => item ? [[item.asset.id, item] as const] : [])).values()].slice(0, 2);
  const family = (white ?? first)?.series;
  const set = family?.identity.kind === 'verified-set'
    ? readyMadeSets.find(product => family.identity.kind === 'verified-set' && product.id === family.identity.setId)
    : undefined;
  const cover = set && mediaForSet(set).photos[0];
  const group = photos.find(({ asset, series }) => series === family && asset.subject.view === 'group');
  const video = videos.find(({ series }) => series === family)
    ?? videos.find(({ relation }) => relation.kind === 'style-reference' && relation.kind === first?.relation.kind);
  const original = <T extends { asset: { id: string } }>(item: T) => ({...item, key: item.asset.id, white: false});
  const related = layout === 'photo-reel' ? [
    ...angles.map(original),
    ...(white ? [{ ...white, key: white.asset.id + '-white', white: true }] : []),
    ...(video ? [original(video)] : []),
    ...(cover ? [{ ...original(cover), relation: { ...cover.relation, kind: 'style-reference' as const }, series: family! }]
      : group && !angles.includes(group) ? [original(group)] : []),
  ] : [...photos, ...videos].map(original);
  const file = (item: (typeof related)[number]) => item.asset.kind === 'video' ? item.asset.poster
    : diePhotoSource(item.asset.src, item.white ? 'white' : 'original').src;
  const [selected, setSelected] = useState<string | null>(null);
  const [unavailable, setUnavailable] = useState<readonly string[]>([]);
  const dialog = useRef<HTMLDialogElement>(null);
  const strip = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const scroller = strip.current;
    if (!scroller) return;
    updateReelEdges(scroller);
    const resize = new ResizeObserver(() => updateReelEdges(scroller));
    resize.observe(scroller);
    return () => resize.disconnect();
  }, [related.length]);
  const active = related.find(({ key }) => key === selected);
  const markUnavailable = (id: string) => setUnavailable(previous => previous.includes(id) ? previous : [...previous, id]);
  const open = (id: string) => {
    setSelected(id);
    dialog.current?.showModal();
  };
  const copy = <div className={styles.copy + ' prose inspect-media-copy'}>
    {heading && <h2>{heading}</h2>}
    <p data-inspect-description="">{description}</p>
  </div>;
  return <div className={styles.media + ' inspect-media'}>
    {heading && <>{copy}{actions && <div className="inspect-media-actions">{actions}</div>}</>}
    {related.length > 0 && <div ref={strip} className={styles.strip + ' reel inspect-interactive inspect-thumbs'}
      role="group" aria-label={productCopy.inspectorMedia} tabIndex={0}
      data-can-scroll-start="false" data-can-scroll-end="false" onScroll={event => updateReelEdges(event.currentTarget)}>
      {related.map(item => { const { asset, relation, series, key, white } = item; return <button key={key} type="button" className={styles.thumbnail + ' inspect-thumb'} data-media-id={key} data-photo-background={white ? "white" : undefined}
        data-media-relation={relation.kind} disabled={unavailable.includes(key)}
        aria-label={asset.kind === 'video' ? asset.alt : productCopy.photoPrefix + asset.alt + (white ? " · белый фон" : "")}
        title={series.title} onClick={() => open(key)}>
        {unavailable.includes(key) ? <span>—</span> : <SampleImage src={mediaUrl(file(item))} alt="" width={80} height={80}
          loading="lazy" onUnavailable={asset.kind === 'photo' ? () => markUnavailable(key) : undefined} />}
        {asset.kind === 'video' && <Play className="icon" aria-hidden="true" />}
      </button>; })}
    </div>}
    {!heading && copy}
    <dialog ref={dialog} className={styles.lightbox + ' inspect-media-dialog inspect-interactive'}
      aria-label={productCopy.photoView} onClose={() => { if (!dialog.current?.open) setSelected(null); }}
      onClick={event => { if (event.target === event.currentTarget) event.currentTarget.close(); }}
      onKeyDown={event => event.stopPropagation()}>
      <button className={styles.lightboxClose} type="button" aria-label={lightboxLabels.Close}
        autoFocus onClick={() => dialog.current?.close()}><XMarkIcon aria-hidden="true" /></button>
      {active && <div className={styles.lightboxStage + ' inspect-media-stage'}>
        {unavailable.includes(active.key) ? <span className="visually-hidden" role="status">{productCopy.localMediaUnavailable}</span> :
          active.asset.kind === 'photo' ? <SampleImage src={mediaUrl(file(active))} data-photo-background={active.white ? "white" : undefined} alt={active.asset.alt} width={active.asset.width}
            height={active.asset.height} onUnavailable={() => markUnavailable(active.key)} /> :
          <video key={active.asset.id} src={mediaUrl(active.asset.src)} poster={mediaUrl(active.asset.poster)} controls playsInline preload="metadata"
            aria-label={active.asset.alt} onError={() => markUnavailable(active.key)} />}
      </div>}
    </dialog>
  </div>;
}

/** A static reference, never a second renderer or a claim that the sample is this set. */
export function InspectorStaticMedia({ configuration, diceType }: { configuration: SetConfiguration; diceType: DiceType }) {
  const { photos } = mediaForSet(configuration, diceType);
  const [unavailable, setUnavailable] = useState<readonly string[]>([]);
  const failed = (src: string) => setUnavailable(previous => previous.includes(src) ? previous : [...previous, src]);
  const photo = photos.find(({ asset }) => !asset.src.startsWith("/photos/about-review/") && !unavailable.includes(asset.src));
  const representation = dieRepresentation(diceType, configuration);
  const poster = representation.poster;
  const source = photo?.asset.src ?? (poster && !unavailable.includes(poster) ? poster : null);
  const caption = photo ? productCopy.shapeReference : source ?
    productCopy.modelSketch + (representation.posterFidelity === 'approximation' ? ' · ' + productCopy.approximatePoster : '') :
    productCopy.localMediaUnavailable;
  return <figure className="inspect-static-media" data-media-id={photo?.asset.id ?? (source ? 'poster' : 'unavailable')}>
    {source && <SampleImage key={source} src={mediaUrl(source)} alt={photo?.asset.alt ?? diceType.toUpperCase()} onUnavailable={() => failed(source)} />}
    <figcaption>{caption}</figcaption>
  </figure>;
}
