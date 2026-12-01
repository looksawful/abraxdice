'use client';

import { useState } from 'react';
import Lightbox from 'yet-another-react-lightbox';
import 'yet-another-react-lightbox/styles.css';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Orbit, ShoppingBag } from 'lucide-react';
import { SET_DRAFT_KEY, setProducts as presets, setPalette, setFonts, setFillers, setDieForms, priceForSet, formatSetPrice, getSetModel, setThumbnail } from '@/lib/setPrototype';
import { photoPath } from '@/lib/photoAssets';
import Breadcrumbs, { catalogCrumb } from './Breadcrumbs';
import PrototypeDie from './PrototypeDie';
import { useCart } from './CartState';

export default function ProductDetail() {
  const params = useSearchParams();
  const router = useRouter();
  const [view, setView] = useState<number | 'model'>(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const { add } = useCart();
  const index = Math.max(0, presets.findIndex(p => p.id === params.get('item')));
  const product = presets[index];
  const photos = [photoPath(index), photoPath((index + 1) % presets.length), photoPath((index + 2) % presets.length)];
  const buy = () => {
    add(product.config); router.push('/cart');
  };
  return <section className="wrapper section page-section product-detail-page">
    <Breadcrumbs current={product.title} ancestors={[catalogCrumb]} />
    <div className="product-detail">
      <div className="product-detail-gallery">
        <div className="product-detail-main">
          {view === 'model' ? <PrototypeDie model={getSetModel('d20', product.config)} color={setPalette.find(color => color.id === product.config.color)!.preview} clear={product.config.color === 'clear'} ink={product.config.ink} filler={product.config.filler} fallback={(process.env.NEXT_PUBLIC_BASE_PATH || '') + setThumbnail('d20', product.config)} label="D20 из набора" /> :
            <button className="product-detail-photo-trigger" type="button"
              onClick={() => setLightboxOpen(true)}
              aria-label={'Увеличить изображение: ' + product.title}>
              <img src={photos[view]} alt="Игральные кубики, пример" width={1000} height={900} />
            </button>}
        </div>
        <div className="product-detail-thumbs cluster" role="group" aria-label="Вид товара">
          {photos.map((photo, number) => (
            <button key={photo} type="button" aria-label={`Фото ${number + 1}`} aria-pressed={view === number} onClick={() => setView(number)}>
              <img src={photo} alt="" width={80} height={80} />
            </button>
          ))}
          <button type="button" aria-pressed={view === 'model'} onClick={() => setView('model')}>
            <Orbit className="icon" aria-hidden="true" /> 3D-вариант
          </button>
        </div>
      </div>
      <div className="product-detail-content stack">
        <p className="eyebrow">Набор из 7 кубиков</p>
        <h1 className="page-title">{product.title}</h1>
        <p>D4, D6, D8, D10, D12, D20 и D%. Единый стиль для всего набора.</p>
        <p>Получение — от трёх дней.</p>
        <dl className="product-specs">
          <div><dt>Форма D4</dt><dd>{setDieForms.d4.find(form => form.id === product.config.forms.d4)?.name}</dd></div>
          <div><dt>Наполнитель</dt><dd>{setFillers.find(x => x.id === product.config.filler)?.name}</dd></div>
          <div><dt>Цвет</dt><dd>{setPalette.find(x => x.id === product.config.color)?.name}</dd></div>
          <div><dt>Шрифт</dt><dd>{setFonts.find(x => x.id === product.config.font)?.name}</dd></div>
        </dl>
        <p className="detail-price">{formatSetPrice(priceForSet(product.config))}</p>
        <button type="button" className="button button-black button-fill" onClick={buy}>
          В корзину <ShoppingBag className="icon" aria-hidden="true" />
        </button>
        <Link className="button button-fill" href={'/constructor?preset=' + product.id} onClick={event => {
          if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
          try { localStorage.setItem(SET_DRAFT_KEY, JSON.stringify(product.config)); event.preventDefault(); router.push('/constructor'); } catch { /* The URL still supplies the preset when storage is unavailable. */ }
        }}>
          Изменить набор
        </Link>
        <Link className="detail-delivery" href={'/production'}>Изготовление и доставка</Link>
      </div>
    </div>
    <Lightbox open={lightboxOpen} close={() => setLightboxOpen(false)}
      index={view === 'model' ? 0 : view}
      slides={photos.map((src, number) => ({ src, alt: `Игральные кубики, пример ${number + 1}` }))}
      carousel={{ finite: true }}
      labels={{ Close: 'Закрыть', Previous: 'Предыдущее изображение', Next: 'Следующее изображение' }}
    />
  </section>;
}
