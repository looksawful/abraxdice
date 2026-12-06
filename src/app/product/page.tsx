import { productCopy } from '@/content/shop';
import { Suspense } from 'react';
import Breadcrumbs, { catalogCrumb } from '@/components/Breadcrumbs';
import ProductDetail from '@/components/ProductDetail';
export default function ProductPage() {
  return <Suspense fallback={<div className="wrapper section page-section stack">
    <Breadcrumbs current={productCopy.fallbackTitle} ancestors={[catalogCrumb]} />
    <p>{productCopy.loading}</p>
  </div>}>
    <ProductDetail />
  </Suspense>;
}
