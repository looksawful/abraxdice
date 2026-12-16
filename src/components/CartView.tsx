'use client';
import { consentCopy } from '@/content/legal/consent';
import { cartCopy, checkoutDemoCopy, checkoutFeedback, productCopy } from '@/content/shop';
import { topbarCopy } from '@/content/common';
import { deliveryTitle } from '@/content/delivery';
import { contactsCopy } from '@/content/contacts';
import Link from 'next/link';
import OrderContact from './OrderContact';
import { isPagesReview } from '@/lib/reviewPrototype';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { MinusIcon as Minus, PlusIcon as Plus, ShoppingBagIcon as ShoppingBag, ChevronLeftIcon as ChevronLeft, XMarkIcon as X, PencilIcon as Pencil } from '@heroicons/react/24/outline';
import { useCart } from './CartState';
import { describeSet, formatSetPrice, setThumbnail } from '@/lib/setPrototype';
import { cartOrderMessage, cartReadySet, cartSetPrice, setCartTotal } from '@/lib/setCart';
import { mediaUrl } from '@/lib/catalogMedia';

const previewStates = ['loading', 'sending', 'success', 'failure', 'validation'] as const;
type CheckoutPreview = (typeof previewStates)[number];
const subscribePreview = (listener: () => void) => {
  window.addEventListener('popstate', listener);
  return () => window.removeEventListener('popstate', listener);
};
function readPreview(): CheckoutPreview | undefined {
  if (!isPagesReview && !['localhost', '127.0.0.1', '[::1]'].includes(window.location.hostname)) return;
  const requested = new URLSearchParams(window.location.search).get('preview');
  return previewStates.find(state => state === requested);
}

function CheckoutStatus({ state, preview, onBack }: {
  state: CheckoutPreview;
  preview: boolean;
  onBack: (checkout: boolean) => void;
}) {
  const copy = checkoutFeedback[state];
  const waiting = state === 'loading' || state === 'sending';
  return <section className="checkout-status stack" aria-labelledby="checkout-status-title" data-state={state}>
    <div className="checkout-status-copy stack" role="status" aria-busy={waiting}>
      {preview && <p className="checkout-preview-label">{cartCopy.preview}</p>}
      <p className="checkout-status-label">{copy.label}</p>
      <h2 id="checkout-status-title">{copy.title}</h2>
      <p className="checkout-note">{preview && isPagesReview ? checkoutDemoCopy.notice : copy.description}</p>
    </div>
    {state === 'success' && <Link className="button button-black" href="/catalog">{cartCopy.backToCatalog}</Link>}
    {preview && isPagesReview && <Link className="button button-outline" href="/checkout">{cartCopy.backToCheckout}</Link>}
    {!isPagesReview && (state === 'failure' || state === 'validation') && <div className="checkout-actions stack">
      <button className="button button-black" type="button" onClick={() => onBack(true)}>{state === 'failure' ? cartCopy.backToCheckout : cartCopy.backToForm}</button>
      {state === 'failure' && <button className="button button-outline" type="button" onClick={() => onBack(false)}>{cartCopy.back}</button>}
    </div>}
  </section>;
}

export default function CartView() {
  const { items, change, remove, clear, ready, persistence } = useCart();
  const [checkout, setCheckout] = useState(false);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const focusHeading = useRef(false);
  const [consent, setConsent] = useState(false);
  const [previewDismissed, setPreviewDismissed] = useState(false);
  const [fields, setFields] = useState({ name: '', email: '', phone: '', address: '' });
  const preview = useSyncExternalStore(subscribePreview, readPreview, () => undefined);
  const previewState = previewDismissed ? undefined : preview;
  const showingCheckout = Boolean(ready && items.length && checkout);
  const total = setCartTotal(items);
  useEffect(() => {
    if (!focusHeading.current) return;
    focusHeading.current = false;
    headingRef.current?.focus();
  }, [showingCheckout, previewState]);
  const updateField = (field: keyof typeof fields, value: string) => setFields(current => ({ ...current, [field]: value }));
  function goToCheckout(next: boolean) {
    focusHeading.current = true;
    setPreviewDismissed(true);
    setCheckout(next);
  }
  const title = showingCheckout || (previewState && previewState !== 'loading') ? cartCopy.checkout : topbarCopy.cart;
  const focusedState = Boolean(previewState || !ready || !items.length);
  return <section className="wrapper cart-page stack" data-cart-focused={focusedState ? '' : undefined}>
    {showingCheckout && !previewState && <button className="cart-back" type="button" onClick={() => goToCheckout(false)}><ChevronLeft className="icon" aria-hidden="true" />{cartCopy.back}</button>}
    <h1 className="page-title" ref={headingRef} tabIndex={-1}>{title}</h1>
    {ready && persistence !== 'local' && <p className="checkout-note" role="status">{persistence === 'session' ? cartCopy.session : cartCopy.memory}</p>}
    {previewState ? <CheckoutStatus state={previewState} preview onBack={goToCheckout} /> :
    !ready ? <CheckoutStatus state="loading" preview={false} onBack={goToCheckout} /> :
    !items.length ? <div className="empty-state stack">
      <ShoppingBag className="empty-icon" aria-hidden="true" />
      <h2>{cartCopy.emptyTitle}</h2>
      <p className="checkout-note">{isPagesReview ? checkoutDemoCopy.disabledCart : cartCopy.emptyText}</p>
      <div className="checkout-actions stack">
        {isPagesReview && <Link href="/checkout" className="button button-black">{checkoutDemoCopy.seeCheckout}</Link>}
        <Link href="/constructor" className={isPagesReview ? "button button-outline" : "button button-black"}>{cartCopy.configure}</Link>
        <Link href="/catalog" className="button button-outline">{cartCopy.browse}</Link>
      </div>
    </div> : <div className="cart-layout" data-view={showingCheckout ? 'checkout' : 'basket'}>
      {showingCheckout ? <form id="set-checkout" className="checkout-form stack" onSubmit={event => event.preventDefault()}>
        <h2>{cartCopy.contactTitle}</h2>
        <p className="checkout-note">{cartCopy.demoFormNote}</p>
        <label>{cartCopy.name}<input name="name" autoComplete="name" required value={fields.name} onChange={event => updateField('name', event.target.value)} /></label>
        <label>{cartCopy.email}<input name="email" type="email" autoComplete="email" required value={fields.email} onChange={event => updateField('email', event.target.value)} /></label>
        <label>{cartCopy.phone}<input name="phone" type="tel" autoComplete="tel" required value={fields.phone} onChange={event => updateField('phone', event.target.value)} /></label>
        <label>{cartCopy.address}<textarea name="address" autoComplete="street-address" required rows={3} value={fields.address} onChange={event => updateField('address', event.target.value)} /></label>
        <p className="checkout-note">{cartCopy.arrival}</p>
        <div className="cart-consent">
          <label><input type="checkbox" required checked={consent} onChange={event => setConsent(event.target.checked)} />{cartCopy.consent}</label>
          <Link className="checkout-note" href="/consent">{consentCopy.shortTitle}</Link>
        </div>
      </form> : <div className="cart-lines stack">{items.map(item => {
        const product = cartReadySet(item);
        const description = product?.title ?? describeSet(item.config);
        return <article className="cart-entry" key={item.id} data-cart-id={item.id}>
        <div className="cart-entry-media"><img src={mediaUrl(product?.photo.src ?? setThumbnail('d20', item.config))} alt={product?.title ?? productCopy.d20Alt} width={160} height={160} /></div>
        <div className="stack cart-entry-copy"><div className="cart-entry-title"><h2>{product?.title ?? productCopy.setTitle}</h2>{!product && <Link className="cart-icon" href={'/constructor?edit=' + encodeURIComponent(item.id)} aria-label={cartCopy.editPrefix + describeSet(item.config)}><Pencil className="icon" aria-hidden="true" /></Link>}</div><p>{product ? (product.dice.length === 6 ? productCopy.setSix : productCopy.setTitle) : description}</p><p className="cart-price">{formatSetPrice(cartSetPrice(item), !product)}{cartCopy.perSet}</p></div>
        <div className="cart-entry-actions">
          <div className="quantity cluster" aria-label={cartCopy.quantityPrefix + description}><button type="button" aria-label={cartCopy.decrease} onClick={() => change(item.id, -1)}><Minus className="icon" aria-hidden="true" /></button><span aria-live="polite">{item.quantity}</span><button type="button" aria-label={cartCopy.increase} disabled={item.quantity >= 99} onClick={() => change(item.id, 1)}><Plus className="icon" aria-hidden="true" /></button></div>
          <button type="button" className="cart-icon" aria-label={cartCopy.removePrefix + description} onClick={() => remove(item.id)}><X className="icon" aria-hidden="true" /></button>
        </div>
      </article>; })}</div>}
      <aside className="cart-summary stack" aria-labelledby="cart-total-heading">
        <div className="cart-pricing stack">
          <h2 id="cart-total-heading">{cartCopy.total}</h2>
          <p className="cart-total" aria-live="polite">{formatSetPrice(total, items.some(item => !cartReadySet(item)))}</p>
          <p className="checkout-note">{cartCopy.deliverySeparate} {!showingCheckout && <Link href="/delivery">{deliveryTitle}</Link>}</p>
          {!showingCheckout && <p className="checkout-note">{isPagesReview ? checkoutDemoCopy.disabledCart : cartCopy.notOpen}</p>}
        </div>
        <div className="checkout-actions stack">
          {!isPagesReview && <OrderContact className="button button-black" message={cartOrderMessage(items)}>{contactsCopy.action}</OrderContact>}
          {showingCheckout ? <>
            <p className="checkout-note" role="status">{cartCopy.notOpen}</p>
            <button type="submit" form="set-checkout" className="button button-black" disabled>{cartCopy.submit}</button>
          </> : <>
            {isPagesReview ? <Link className="button button-black" href="/checkout">{checkoutDemoCopy.seeCheckout}</Link> : <button type="button" className="button button-outline" onClick={() => goToCheckout(true)}>{cartCopy.order}</button>}
            <button type="button" className="text-action" onClick={clear}>{cartCopy.clear}</button>
          </>}
        </div>
      </aside>
    </div>}
  </section>;
}
