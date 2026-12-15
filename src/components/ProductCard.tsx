'use client';

import { productCopy } from '@/content/shop';
import { useState } from 'react';
import { PlusIcon as Plus, ShoppingBagIcon as ShoppingBag } from '@heroicons/react/24/outline';
import Link from 'next/link';
import { useCart } from './CartState';
import SampleImage from './SampleImage';
import { dieRepresentation, hoverPhotoForSet, mediaForSet, mediaUrl } from '@/lib/catalogMedia';
import { formatSetPrice, getReadyMadeSetAvailability, type ReadyMadeSet } from '@/lib/setPrototype';
import styles from './ProductMediaGallery.module.css';

export default function ProductCard({ product, duplicate = false, presentation = "catalog" }: {
  product: ReadyMadeSet;
  duplicate?: boolean;
  presentation?: "catalog" | "photo" | "compact";
}) {
  const { add, items, ready } = useCart();
  const [announcement, setAnnouncement] = useState('');
  const [unavailableCover, setUnavailableCover] = useState<string | null>(null);
  const cover = mediaForSet(product).photos[0];
  const showingPhoto = cover !== undefined && cover.asset.id !== unavailableCover;
  const hoverPhoto = showingPhoto ? hoverPhotoForSet(product.id)?.registered : undefined;
  const [loadedHoverSrc, setLoadedHoverSrc] = useState<string | null>(null);
  const hoverImage = hoverPhoto && <SampleImage className="product-hover-photo" src={mediaUrl(hoverPhoto.src)}
    alt="" aria-hidden="true" width={hoverPhoto.width} height={hoverPhoto.height} loading="lazy" decoding="async"
    data-loaded={loadedHoverSrc === hoverPhoto.src} onAvailable={() => setLoadedHoverSrc(hoverPhoto.src)}
    onUnavailable={() => setLoadedHoverSrc(null)} />;
  const render = dieRepresentation('d20', product.config);
  const quantity = items.filter(item =>
    item.readySetId === product.id
  ).reduce((sum, item) => sum + item.quantity, 0);
  const detailsUrl = '/product?item=' + encodeURIComponent(product.id);
  const availability = getReadyMadeSetAvailability(product);
  const attributes = product.dice.length === 6 ? productCopy.setSix : productCopy.setTitle;

  const addToCart = () => {
    if (!ready || availability === 'unavailable') return;
    add(product.config, product.id);
    setAnnouncement(quantity < 99 ? product.title + productCopy.addedSuffix : product.title + productCopy.maximumSuffix);
  };

  if (presentation === "photo") return <article className="product product-photo" data-set-color={product.config.style.bodyColor}>
    {showingPhoto && <SampleImage src={mediaUrl(cover.asset.src)} alt={cover.asset.alt} width={cover.asset.width}
      height={cover.asset.height} loading="lazy" decoding="async" onUnavailable={() => setUnavailableCover(cover.asset.id)} />}
    {hoverImage}
    <Link className="product-open" href={detailsUrl} tabIndex={duplicate ? -1 : undefined}
      aria-label={productCopy.openPrefix + product.title} />
  </article>;

  const compact = presentation === "compact";
  const AddIcon = compact ? ShoppingBag : Plus;
  return <article className={compact ? "product product-compact" : "product stack"} data-set-color={product.config.style.bodyColor}>
    <div className="product-media">
      <div className={'product-visual frame' + (showingPhoto ? '' : ' ' + styles.coverRender)}
        data-media-relation={showingPhoto ? cover.relation.kind : render.kind === 'model' ? 'render' : 'missing'}
        title={showingPhoto && cover.relation.kind !== 'verified-set' ? productCopy.styleReference : undefined}>
        {showingPhoto ? <SampleImage src={mediaUrl(cover.asset.src)} alt={cover.asset.alt}
          width={cover.asset.width} height={cover.asset.height} loading="lazy" decoding="async"
          onUnavailable={() => setUnavailableCover(cover.asset.id)} /> :
          render.kind === 'model' ? <img src={mediaUrl(render.poster)} alt={productCopy.modelSketch + ' D20'} width={1000} height={800}
            loading="lazy" decoding="async" /> : <span className={styles.missingModel}>{productCopy.modelUnavailable}</span>}
        {hoverImage}
      </div>
      {!compact && (!showingPhoto || cover.relation.kind === 'verified-set') && <span className={styles.cardLabel}>
        {showingPhoto ? productCopy.verifiedSetMedia
          : render.kind === 'model' ? productCopy.modelSketch + ' D20' : productCopy.modelUnavailable}
      </span>}
    </div>
    <div className="product-copy stack">
      <h3>{product.title}</h3>
      {!compact && <p className="product-attributes">{attributes} · {availability === 'available' ? productCopy.available : availability === 'unavailable' ? productCopy.unavailable : productCopy.unknownAvailability}</p>}
      <p className="product-price">{formatSetPrice(product.priceKopecks)}</p>
    </div>
    <Link className="product-open" href={detailsUrl} tabIndex={duplicate ? -1 : undefined}
      aria-label={productCopy.openPrefix + product.title} />
    <div className="product-actions">
      <button type="button" className="button product-add" onClick={addToCart} disabled={!ready || availability === 'unavailable'}
        tabIndex={duplicate ? -1 : undefined}
        aria-label={productCopy.addPrefix + product.title + (quantity ? productCopy.inCartPrefix + quantity : '')}>
        <AddIcon className="icon" aria-hidden="true" />
        <span className="product-add-label">{productCopy.add}</span>
        {quantity > 0 && <span className="product-add-count" key={quantity} aria-hidden="true">{quantity}</span>}
      </button>
      {!duplicate && <span className="visually-hidden" role="status" aria-live="polite" aria-atomic="true">{announcement}</span>}
    </div>
  </article>;
}
