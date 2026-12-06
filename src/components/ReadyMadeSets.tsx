import { catalogCopy } from '@/content/shop';
import Link from 'next/link';
import ProductGallery from './ProductGallery';

export default function ReadyMadeSets() {
  return <section className="section stack ready-made-sets" id="catalog">
      <div className="wrapper ready-made-sets-heading prose">
        <h2 className="section-title">{catalogCopy.title}</h2>
        <p>{catalogCopy.intro}</p>
      </div>
      <ProductGallery mode="reel" />
      <div className="wrapper ready-made-sets-footer">
        <Link className="catalog-link" href="/catalog">{catalogCopy.all} <span aria-hidden="true">↗</span></Link>
      </div>
    </section>;
}
