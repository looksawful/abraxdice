'use client';

import { cartCopy, productCopy } from '@/content/shop';
import { deliveryTitle } from '@/content/delivery';
import { orderTelegram } from '@/content/contacts';
import OrderContact from './OrderContact';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { ShoppingBagIcon as ShoppingBag } from '@heroicons/react/24/outline';
import { readyMadeSets, getReadyMadeSetAvailability, formatSetPrice } from '@/lib/setPrototype';
import { launchPackagingPhoto } from '@/content/launchSets';
import { mediaUrl } from '@/lib/catalogMedia';
import Breadcrumbs, { catalogCrumb } from './Breadcrumbs';
import ProductMediaGallery from './ProductMediaGallery';
import { useCart } from './CartState';

export default function ProductDetail() {
  const params = useSearchParams();
  const router = useRouter();
  const { add, ready } = useCart();
  const setId = params.get('item');
  const product = setId === null ? readyMadeSets[0] : readyMadeSets.find(set => set.id === setId);
  if (!product) return <section className="wrapper section page-section stack">
    <Breadcrumbs current={productCopy.notFound} ancestors={[catalogCrumb]} />
    <h1 className="page-title">{productCopy.notFound}</h1>
    <p>{productCopy.notFoundHint}</p>
    <Link className="button button-black" href="/catalog">{cartCopy.backToCatalog}</Link>
  </section>;
  const availability = getReadyMadeSetAvailability(product);
  const buy = () => {
    if (!ready || availability === 'unavailable') return;
    add(product.config, product.id); router.push('/cart');
  };
  return <section className="wrapper section page-section product-detail-page">
    <Breadcrumbs current={product.title} ancestors={[catalogCrumb]} />
    <div className="product-detail">
      <ProductMediaGallery key={product.id} product={product} />
      <div className="product-detail-content stack">
        <p className="eyebrow">{product.dice.length === 6 ? productCopy.setSix : productCopy.setTitle}</p>
        <h1 className="page-title">{product.title}</h1>
        <p>{product.dice.map(type => type.toUpperCase()).join(', ')}</p>
        <p>{productCopy.previewPurchase} <OrderContact>{orderTelegram.handle}</OrderContact></p>
        <p>{productCopy.makerMaterial}</p>
        <details>
          <summary>{productCopy.pouch}</summary>
          <p>{productCopy.pouchColors}</p>
          <img src={mediaUrl(launchPackagingPhoto.src)} width={launchPackagingPhoto.width} height={launchPackagingPhoto.height}
            alt={launchPackagingPhoto.title} loading="lazy" style={{ maxWidth: '100%', height: 'auto' }} />
        </details>
        <p className="detail-price">{formatSetPrice(product.priceKopecks)}</p>
        <p>{availability === 'available' ? productCopy.available : availability === 'unavailable' ? productCopy.unavailable : productCopy.unknownAvailability}</p>
        <button type="button" className="button button-black button-fill" onClick={buy} disabled={!ready || availability === 'unavailable'}>
          {productCopy.buy} <ShoppingBag className="icon" aria-hidden="true" />
        </button>
        <Link className="button button-fill" href="/constructor">{productCopy.similar}</Link>
        <Link className="detail-delivery" href={'/delivery'}>{deliveryTitle}</Link>
      </div>
    </div>
  </section>;
}
