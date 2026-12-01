import Link from 'next/link';
import ProductGallery from './ProductGallery';

export default function InStock() {
  return <section className="section stack in-stock" id="catalog">
      <div className="wrapper in-stock-heading prose">
        <h2 className="section-title">Наборы кубиков</h2>
        <p>Семь кубиков в едином стиле. Получение — от трёх дней.</p>
      </div>
      <ProductGallery mode="reel" />
      <div className="wrapper in-stock-footer">
        <Link className="catalog-link" href="/catalog">Весь каталог <span aria-hidden="true">↗</span></Link>
      </div>
    </section>;
}
