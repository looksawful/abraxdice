import Link from 'next/link';
import ProductGallery from './ProductGallery';

export default function ReadyMadeSets() {
  return <section className="section stack ready-made-sets" id="catalog">
      <div className="wrapper ready-made-sets-heading prose">
        <h2 className="section-title">Наборы кубиков</h2>
        <p>Семь кубиков в едином стиле. Получение — от трёх дней.</p>
      </div>
      <ProductGallery mode="reel" />
      <div className="wrapper ready-made-sets-footer">
        <Link className="catalog-link" href="/catalog">Весь каталог <span aria-hidden="true">↗</span></Link>
      </div>
    </section>;
}
