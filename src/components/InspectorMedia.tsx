'use client';
import { useRef, useState } from 'react';
import { PlayIcon as Play } from '@heroicons/react/24/outline';
import { productCopy } from '@/content/shop';
import type { DiceType } from '@/lib/catalog';
import type { SetConfiguration } from '@/lib/setPrototype';
import { dieRepresentation, mediaForSet, mediaUrl } from '@/lib/catalogMedia';
import SampleImage from './SampleImage';

export default function InspectorMedia({ configuration, diceType }: { configuration: SetConfiguration; diceType: DiceType }) {
  const { photos, videos } = mediaForSet(configuration, diceType);
  const related = [...photos, ...videos];
  const [selected, setSelected] = useState<string | null>(null);
  const [showAll, setShowAll] = useState(false);
  const [unavailable, setUnavailable] = useState<readonly string[]>([]);
  const dialog = useRef<HTMLDialogElement>(null);
  const active = related.find(({ asset }) => asset.id === selected);
  const markUnavailable = (id: string) => setUnavailable(previous => previous.includes(id) ? previous : [...previous, id]);
  const open = (id: string) => {
    setSelected(id);
    dialog.current?.showModal();
  };
  return <details className="inspect-interactive inspect-media stack">
    <summary>{productCopy.shapeExamples} {diceType.toUpperCase()}</summary>
    <small>{productCopy.examplesHint}</small>
    {related.length > 0 && <div className="inspect-thumbs" role="group" aria-label={productCopy.photoView}>
      {(showAll ? related : related.slice(0, 4)).map(({ asset, relation, series }) => <button key={asset.id} type="button" className="inspect-thumb" data-media-id={asset.id}
        data-media-relation={relation.kind} disabled={unavailable.includes(asset.id)}
        aria-label={asset.kind === 'video' ? asset.alt : productCopy.photoPrefix + asset.alt}
        title={series.title} onClick={() => open(asset.id)}>
        {unavailable.includes(asset.id) ? <span>—</span> : <SampleImage src={mediaUrl(asset.kind === 'photo' ? asset.src : asset.poster)} alt="" width={80} height={80}
          loading="lazy" onUnavailable={asset.kind === 'photo' ? () => markUnavailable(asset.id) : undefined} />}
        {asset.kind === 'video' && <Play className="icon" aria-hidden="true" />}
      </button>)}
    </div>}
    {related.length > 4 && <button className="text-action" type="button" aria-expanded={showAll} onClick={() => setShowAll(!showAll)}>
      {showAll ? productCopy.fewerExamples : productCopy.allExamples + ' (' + related.length + ')'}
    </button>}
    <dialog ref={dialog} className="inspect-media-dialog" aria-label={productCopy.photoView} onClose={() => { if (!dialog.current?.open) setSelected(null); }}
      onKeyDown={event => event.stopPropagation()}>
      <header className="cluster">
        <p>{active?.series.title}</p>
        <button className="button button-secondary" type="button" onClick={() => dialog.current?.close()}>Закрыть</button>
      </header>
      {active && <div className="inspect-media-stage">
        {unavailable.includes(active.asset.id) ? <p role="status">{productCopy.localMediaUnavailable}</p> :
          active.asset.kind === 'photo' ? <SampleImage src={mediaUrl(active.asset.src)} alt={active.asset.alt} width={active.asset.width}
            height={active.asset.height} onUnavailable={() => markUnavailable(active.asset.id)} /> :
          <video key={active.asset.id} src={mediaUrl(active.asset.src)} poster={mediaUrl(active.asset.poster)} controls playsInline preload="metadata"
            aria-label={active.asset.alt} onError={() => markUnavailable(active.asset.id)} />}
      </div>}
      {active && <p>{active.relation.kind === 'shape-reference' ? productCopy.shapeReference : productCopy.styleReference}</p>}
    </dialog>
  </details>;
}

/** A static reference, never a second renderer or a claim that the sample is this set. */
export function InspectorStaticMedia({ configuration, diceType }: { configuration: SetConfiguration; diceType: DiceType }) {
  const { photos } = mediaForSet(configuration, diceType);
  const [unavailable, setUnavailable] = useState<readonly string[]>([]);
  const failed = (src: string) => setUnavailable(previous => previous.includes(src) ? previous : [...previous, src]);
  const photo = photos.find(({ asset }) => !unavailable.includes(asset.src));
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
