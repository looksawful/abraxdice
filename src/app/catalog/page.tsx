import { catalogCopy } from '@/content/shop';
import ProductGallery from '@/components/ProductGallery';
import Breadcrumbs, { catalogCrumb } from '@/components/Breadcrumbs';

export default function CatalogPage() {
  return <section className="wrapper section page-section stack">
    <Breadcrumbs current={catalogCrumb.label} />
    <h1 className="page-title">{catalogCopy.title}</h1>
    <p>{catalogCopy.intro}</p>
    <ProductGallery mode="grid" />
  </section>;
}
