'use client';
import { consentCopy } from '@/content/legal/consent';
import { cartCopy, productCopy } from '@/content/shop';
import { topbarCopy } from '@/content/common';
import { deliveryTitle } from '@/content/delivery';
import Link from 'next/link';
import { useState } from 'react';
import { MinusIcon as Minus, PlusIcon as Plus, ShoppingBagIcon as ShoppingBag, XMarkIcon as X, PencilIcon as Pencil } from '@heroicons/react/24/outline';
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
  <Breadcrumbs current={checkout ? cartCopy.checkout : topbarCopy.cart} />
  <h1 className="page-title">{checkout ? cartCopy.checkout : topbarCopy.cart}</h1>
  {ready && persistence !== 'local' && <p role="status">{persistence === 'session' ? cartCopy.session : cartCopy.memory}</p>}
  {!ready ? <p role="status">{cartCopy.loading}</p> : !items.length ? <div className="empty-state stack"><ShoppingBag className="empty-icon" aria-hidden="true" /><h2>{cartCopy.emptyTitle}</h2><p>{cartCopy.emptyText}</p><Link href="/constructor" className="button button-black">{cartCopy.configure}</Link><Link href="/catalog">{cartCopy.browse}</Link></div> : <>
   <div className="cart-lines stack">{items.map(item => <article className="cart-entry" key={item.id} data-cart-id={item.id}>
    <div className="cart-entry-media"><img src={(process.env.NEXT_PUBLIC_BASE_PATH || '') + setThumbnail('d20', item.config)} alt={productCopy.d20Alt} width={160} height={160} /></div>
    <div className="stack cart-entry-copy"><div className="cart-entry-title"><h2>{productCopy.setTitle}</h2><Link className="cart-icon" href={'/constructor?edit=' + encodeURIComponent(item.id)} aria-label={cartCopy.editPrefix + describeSet(item.config)}><Pencil className="icon" aria-hidden="true" /></Link></div><p>{describeSet(item.config)}</p><p className="cart-price">{formatSetPrice(priceForSet(item.config))}{cartCopy.perSet}</p></div>
    <div className="cart-entry-actions"><div className="quantity cluster" aria-label={cartCopy.quantityPrefix + describeSet(item.config)}><button type="button" aria-label={cartCopy.decrease} onClick={() => change(item.id, -1)}><Minus className="icon" aria-hidden="true" /></button><span aria-live="polite">{item.quantity}</span><button type="button" aria-label={cartCopy.increase} disabled={item.quantity >= 99} onClick={() => change(item.id, 1)}><Plus className="icon" aria-hidden="true" /></button></div><button type="button" className="cart-icon" aria-label={cartCopy.removePrefix + describeSet(item.config)} onClick={() => remove(item.id)}><X className="icon" aria-hidden="true" /></button></div>
   </article>)}</div>
   {checkout && <form id="set-checkout" className="checkout-form stack" onSubmit={event => event.preventDefault()}><h2>{cartCopy.contactTitle}</h2><label>{cartCopy.name}<input name="name" autoComplete="name" required /></label><label>{cartCopy.email}<input name="email" type="email" autoComplete="email" required /></label><label>{cartCopy.phone}<input name="phone" type="tel" autoComplete="tel" required /></label><label>{cartCopy.address}<textarea name="address" autoComplete="street-address" required rows={3} /></label><p>{cartCopy.arrival}</p><label className="checkout-consent"><input type="checkbox" required checked={consent} onChange={event => setConsent(event.target.checked)} />{cartCopy.consent}</label><Link href="/consent">{consentCopy.shortTitle}</Link></form>}
   <div className="cart-summary stack"><h2>{cartCopy.total}</h2><p className="cart-total" aria-live="polite">{formatSetPrice(total)}</p><Link href="/delivery">{deliveryTitle}</Link>
    {checkout ? <><p role="status">{cartCopy.notOpen}</p><button type="submit" form="set-checkout" className="button button-black" disabled>{cartCopy.order}</button><button type="button" className="text-action" onClick={() => setCheckout(false)}>{cartCopy.back}</button></> : <><button type="button" className="button button-black" onClick={() => setCheckout(true)}>{cartCopy.order}</button><button type="button" className="text-action" onClick={clear}>{cartCopy.clear}</button></>}
   </div>
  </>}
 </section>;
}
