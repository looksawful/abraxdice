import { productCopy } from '@/content/shop';
import { Suspense } from 'react';
import Breadcrumbs, { catalogCrumb } from '@/components/Breadcrumbs';
import ProductDetail from '@/components/ProductDetail';
import DiceLoader from '@/components/DiceLoader';
export default function ProductPage() {
  return <Suspense fallback={<div className="wrapper section page-section stack">
    <Breadcrumbs current={productCopy.fallbackTitle} ancestors={[catalogCrumb]} />
    <div className="page-loading"><DiceLoader active scope="page" label={productCopy.loading} /></div>
  </div>}>
    <ProductDetail />
  </Suspense>;
}
