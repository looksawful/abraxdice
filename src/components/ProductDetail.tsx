'use client';

import { cartCopy, productCopy } from '@/content/shop';
import OrderContact from './OrderContact';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { ShoppingBagIcon as ShoppingBag } from '@heroicons/react/24/outline';
import { readyMadeSets, getReadyMadeSetAvailability, formatSetPrice } from '@/lib/setPrototype';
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
      <ProductMediaGallery key={product.id} product={product}>
      <div className="product-detail-content stack">
        <h1 className="page-title">{product.title}</h1>
        <p className="detail-price">{formatSetPrice(product.priceKopecks)}</p>
        <OrderContact className="button button-pigment button-fill"
          message={`${productCopy.orderDraft} «${product.title}» (${product.id}), ${formatSetPrice(product.priceKopecks)}.`}>
          {productCopy.order}
        </OrderContact>
        <button type="button" className="button button-secondary button-fill" onClick={buy} disabled={!ready || availability === 'unavailable'}>
          {productCopy.buy} <ShoppingBag className="icon" aria-hidden="true" />
        </button>
      </div>
      </ProductMediaGallery>
    </div>
  </section>;
}
