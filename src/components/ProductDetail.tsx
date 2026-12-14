'use client';

import { cartCopy, productCopy } from '@/content/shop';
import { deliveryTitle } from '@/content/delivery';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { ShoppingBagIcon as ShoppingBag } from '@heroicons/react/24/outline';
import { readyMadeSets, canConfigureSet, getReadyMadeSetAvailability, bodyColors, numeralColors, numeralFonts, materials, fillers, getDiceShapes, priceForSet, formatSetPrice } from '@/lib/setPrototype';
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
  const style = product.config.style;
  const buy = () => {
    if (!ready || availability === 'unavailable') return;
    add(product.config); router.push('/cart');
  };
  return <section className="wrapper section page-section product-detail-page">
    <Breadcrumbs current={product.title} ancestors={[catalogCrumb]} />
    <div className="product-detail">
      <ProductMediaGallery key={product.id} product={product} />
      <div className="product-detail-content stack">
        <p className="eyebrow">{productCopy.setTitle}</p>
        <h1 className="page-title">{product.title}</h1>
        <p>{productCopy.sevenDice}</p>
        <p>{productCopy.previewPurchase}</p>
        <dl className="product-specs">
          <div><dt>{productCopy.material}</dt><dd>{materials.find(item => item.id === style.material)?.name}</dd></div>
          <div><dt>{productCopy.color}</dt><dd>{bodyColors.find(item => item.id === style.bodyColor)?.name}</dd></div>
          <div><dt>{productCopy.shape}</dt><dd>{getDiceShapes('d4').find(form => form.id === product.config.forms.d4)?.name}</dd></div>
          <div><dt>{productCopy.font}</dt><dd>{numeralFonts.find(item => item.id === style.numeralFont)?.name}</dd></div>
          <div><dt>{productCopy.ink}</dt><dd>{numeralColors.find(item => item.id === style.numeralColor)?.name}</dd></div>
          <div><dt>{productCopy.filler}</dt><dd>{fillers.find(item => item.id === style.filler)?.name}</dd></div>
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
  </section>;
}
