import { catalogCopy } from '@/content/shop';
import Link from 'next/link';
import ProductGallery from './ProductGallery';

export default function ReadyMadeSets({ layout = "compact-reel" }: { layout?: "compact" | "reel" | "compact-reel" }) {
  const compact = layout !== "reel";
  return <section className={compact ? "section ready-made-sets ready-made-compact" : "section ready-made-sets"} id="catalog" aria-labelledby="ready-made-sets-title">
    <div className="wrapper ready-made-sets-heading">
      <h2 className="section-title" id="ready-made-sets-title">{compact ? catalogCopy.reelLabel : catalogCopy.title}</h2>
      {compact && <p>{catalogCopy.intro}</p>}
    </div>
    <ProductGallery mode={layout} />
    {!compact && <div className="wrapper ready-made-sets-footer">
      <Link className="button button-pigment catalog-link" href="/catalog">{catalogCopy.all} <span aria-hidden="true">↗</span></Link>
    </div>}
  </section>;
}
