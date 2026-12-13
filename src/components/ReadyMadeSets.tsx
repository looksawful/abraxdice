import { catalogCopy } from '@/content/shop';
import Link from 'next/link';
import ProductGallery from './ProductGallery';

export default function ReadyMadeSets() {
  return <section className="section ready-made-sets" id="catalog" aria-labelledby="ready-made-sets-title">
    <div className="wrapper ready-made-sets-heading">
      <h2 className="section-title" id="ready-made-sets-title">{catalogCopy.title}</h2>
    </div>
    <ProductGallery mode="reel" />
    <div className="wrapper ready-made-sets-footer">
      <Link className="button button-pigment catalog-link" href="/catalog">{catalogCopy.all} <span aria-hidden="true">↗</span></Link>
    </div>
  </section>;
}
