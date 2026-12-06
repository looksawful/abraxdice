'use client';

import { productCopy, lightboxLabels } from '@/content/shop';
import { deliveryTitle } from '@/content/delivery';
import { useState } from 'react';
import Lightbox from 'yet-another-react-lightbox';
import 'yet-another-react-lightbox/styles.css';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Orbit, ShoppingBag } from 'lucide-react';
import { readyMadeSets, canConfigureSet, getReadyMadeSetAvailability, bodyColors, numeralFonts, fillers, getDiceShapes, priceForSet, formatSetPrice, getSetModel, setThumbnail } from '@/lib/setPrototype';
import { photoPath } from '@/lib/photoAssets';
import Breadcrumbs, { catalogCrumb } from './Breadcrumbs';
import PrototypeDie from './PrototypeDie';
import { useCart } from './CartState';

export default function ProductDetail() {
  const params = useSearchParams();
  const router = useRouter();
  const [view, setView] = useState<number | 'model'>(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const { add, ready } = useCart();
  const index = Math.max(0, readyMadeSets.findIndex(p => p.id === params.get('item')));
  const product = readyMadeSets[index];
  const availability = getReadyMadeSetAvailability(product);
  const photos = [photoPath(index), photoPath((index + 1) % readyMadeSets.length), photoPath((index + 2) % readyMadeSets.length)];
  const buy = () => {
    if (!ready || availability === 'unavailable') return;
    add(product.config); router.push('/cart');
  };
  return <section className="wrapper section page-section product-detail-page">
    <Breadcrumbs current={product.title} ancestors={[catalogCrumb]} />
    <div className="product-detail">
      <div className="product-detail-gallery">
        <div className="product-detail-main">
          {view === 'model' ? <PrototypeDie model={getSetModel('d20', product.config)} color={bodyColors.find(color => color.id === product.config.style.bodyColor)!.preview} clear={product.config.style.bodyColor === 'clear'} ink={product.config.style.numeralColor} filler={product.config.style.filler} fallback={(process.env.NEXT_PUBLIC_BASE_PATH || '') + setThumbnail('d20', product.config)} label={productCopy.d20Alt} /> :
            <button className="product-detail-photo-trigger" type="button"
              onClick={() => setLightboxOpen(true)}
              aria-label={productCopy.zoomPrefix + product.title}>
              <img src={photos[view]} alt={productCopy.photoExample} width={1000} height={900} />
            </button>}
        </div>
        <div className="product-detail-thumbs cluster" role="group" aria-label={productCopy.photoView}>
          {photos.map((photo, number) => (
            <button key={photo} type="button" aria-label={productCopy.photoPrefix + (number + 1)} aria-pressed={view === number} onClick={() => setView(number)}>
              <img src={photo} alt="" width={80} height={80} />
            </button>
          ))}
          <button type="button" aria-pressed={view === 'model'} onClick={() => setView('model')}>
            <Orbit className="icon" aria-hidden="true" /> {productCopy.modelView}
          </button>
        </div>
      </div>
      <div className="product-detail-content stack">
        <p className="eyebrow">{productCopy.setTitle}</p>
        <h1 className="page-title">{product.title}</h1>
        <p>{productCopy.sevenDice}</p>
        <p>{productCopy.arrival}</p>
        <dl className="product-specs">
          <div><dt>{productCopy.shape}</dt><dd>{getDiceShapes('d4').find(form => form.id === product.config.forms.d4)?.name}</dd></div>
          <div><dt>{productCopy.filler}</dt><dd>{fillers.find(x => x.id === product.config.style.filler)?.name}</dd></div>
          <div><dt>{productCopy.color}</dt><dd>{bodyColors.find(x => x.id === product.config.style.bodyColor)?.name}</dd></div>
          <div><dt>{productCopy.font}</dt><dd>{numeralFonts.find(x => x.id === product.config.style.numeralFont)?.name}</dd></div>
        </dl>
        <p className="detail-price">{formatSetPrice(priceForSet(product.config))}</p>
        <p>{availability === 'available' ? productCopy.available : availability === 'unavailable' ? productCopy.unavailable : productCopy.unknownAvailability}</p>
        <button type="button" className="button button-black button-fill" onClick={buy} disabled={!ready || availability === 'unavailable'}>
          {productCopy.buy} <ShoppingBag className="icon" aria-hidden="true" />
        </button>
        {canConfigureSet(product.config) && <Link className="button button-fill" href={'/constructor?preset=' + encodeURIComponent(product.id)}>
          {productCopy.similar}
        </Link>}
        <Link className="detail-delivery" href={'/delivery'}>{deliveryTitle}</Link>
      </div>
    </div>
    <Lightbox open={lightboxOpen} close={() => setLightboxOpen(false)}
      index={view === 'model' ? 0 : view}
      slides={photos.map((src, number) => ({ src, alt: productCopy.photoExamplePrefix + (number + 1) }))}
      carousel={{ finite: true }}
      labels={lightboxLabels}
    />
  </section>;
}
