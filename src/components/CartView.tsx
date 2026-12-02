'use client';
import Link from 'next/link';
import { useState } from 'react';
import { Minus, Plus, ShoppingBag, X, Pencil } from 'lucide-react';
import { useCart } from './CartState';
import Breadcrumbs from './Breadcrumbs';
import { describeSet, priceForSet, formatSetPrice, setThumbnail } from '@/lib/setPrototype';
import { setCartTotal } from '@/lib/setCart';
export default function CartView() {
 const { items, change, remove, clear, ready, persistence } = useCart();
 const [checkout, setCheckout] = useState(false);
 const [consent, setConsent] = useState(false);
 const total = setCartTotal(items);
 return <section className="wrapper section page-section cart-page stack">
  <Breadcrumbs current={checkout ? 'Оформление заказа' : 'Корзина'} />
  <h1 className="page-title">{checkout ? 'Оформление заказа' : 'Корзина'}</h1>
  {ready && persistence !== 'local' && <p role="status">{persistence === 'session' ? 'Корзина временная и сохраняется только в этой вкладке.' : 'Хранилище недоступно: корзина не сохранится при перезагрузке.'}</p>}
  {!ready ? <p role="status">Загрузка корзины…</p> : !items.length ? <div className="empty-state stack"><ShoppingBag className="empty-icon" aria-hidden="true" /><h2>Пока ничего нет</h2><p>Выберите готовый набор или соберите свой.</p><Link href="/constructor" className="button button-black">Собрать свой набор</Link><Link href="/catalog">Смотреть наборы</Link></div> : <>
   <div className="cart-lines stack">{items.map(item => <article className="cart-entry" key={item.id} data-cart-id={item.id}>
    <div className="cart-entry-media"><img src={(process.env.NEXT_PUBLIC_BASE_PATH || '') + setThumbnail('d20', item.config)} alt="D20 из набора" width={160} height={160} /></div>
    <div className="stack cart-entry-copy"><div className="cart-entry-title"><h2>Набор из 7 кубиков</h2><Link className="cart-icon" href={'/constructor?edit=' + encodeURIComponent(item.id)} aria-label={'Изменить набор: ' + describeSet(item.config)}><Pencil className="icon" aria-hidden="true" /></Link></div><p>{describeSet(item.config)}</p><p className="cart-price">{formatSetPrice(priceForSet(item.config))} / набор</p></div>
    <div className="cart-entry-actions"><div className="quantity cluster" aria-label={'Количество наборов: ' + describeSet(item.config)}><button type="button" aria-label="Уменьшить количество наборов" onClick={() => change(item.id, -1)}><Minus className="icon" aria-hidden="true" /></button><span aria-live="polite">{item.quantity}</span><button type="button" aria-label="Увеличить количество наборов" disabled={item.quantity >= 99} onClick={() => change(item.id, 1)}><Plus className="icon" aria-hidden="true" /></button></div><button type="button" className="cart-icon" aria-label={'Удалить набор: ' + describeSet(item.config)} onClick={() => remove(item.id)}><X className="icon" aria-hidden="true" /></button></div>
   </article>)}</div>
   {checkout && <form id="set-checkout" className="checkout-form stack" onSubmit={event => event.preventDefault()}><h2>Контакты и получение</h2><label>Ваше имя<input name="name" autoComplete="name" required /></label><label>Почта<input name="email" type="email" autoComplete="email" required /></label><label>Телефон<input name="phone" type="tel" autoComplete="tel" required /></label><label>Город и адрес получения<textarea name="address" autoComplete="street-address" required rows={3} /></label><p>Получение — от трёх дней. Способ доставки и её стоимость уточняем при оформлении.</p><label className="checkout-consent"><input type="checkbox" required checked={consent} onChange={event => setConsent(event.target.checked)} />Даю согласие на обработку персональных данных</label><Link href="/consent">Согласие на обработку данных</Link></form>}
   <div className="cart-summary stack"><h2>Итого</h2><p className="cart-total" aria-live="polite">{formatSetPrice(total)}</p><Link href="/delivery">Доставка</Link>
    {checkout ? <><p role="status">Приём заказов на сайте пока не открыт.</p><button type="submit" form="set-checkout" className="button button-black" disabled>Оформить заказ</button><button type="button" className="text-action" onClick={() => setCheckout(false)}>Вернуться в корзину</button></> : <><button type="button" className="button button-black" onClick={() => setCheckout(true)}>Оформить заказ</button><button type="button" className="text-action" onClick={clear}>Очистить корзину</button></>}
   </div>
  </>}
 </section>;
}
