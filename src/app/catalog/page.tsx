import ProductGallery from '@/components/ProductGallery';
import Breadcrumbs, { catalogCrumb } from '@/components/Breadcrumbs';

export default function CatalogPage() {
  return <section className="wrapper section page-section stack">
    <Breadcrumbs current={catalogCrumb.label} />
    <h1 className="page-title">Наборы кубиков</h1>
    <p>Семь кубиков в едином стиле. Получение — от трёх дней.</p>
    <ProductGallery mode="grid" />
  </section>;
}
