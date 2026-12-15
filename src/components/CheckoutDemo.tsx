import Link from 'next/link';
import { CreditCardIcon, ChevronLeftIcon } from '@heroicons/react/24/outline';
import { cartCopy, checkoutDemoCopy } from '@/content/shop';
import { consentCopy } from '@/content/legal/consent';
import { deliveryTitle } from '@/content/delivery';

export default function CheckoutDemo({ step }: { step: 'checkout' | 'payment' }) {
  const payment = step === 'payment';
  const heading = payment ? checkoutDemoCopy.payment : cartCopy.checkout;
  const previous = payment ? '/checkout' : '/cart';
  const fields = [cartCopy.name, cartCopy.email, cartCopy.phone, cartCopy.address];
  return <section className="wrapper cart-page stack">
    <Link className="cart-back" href={previous}><ChevronLeftIcon className="icon" aria-hidden="true" />
      {payment ? cartCopy.backToCheckout : cartCopy.back}
    </Link>
    <h1 className="page-title">{heading}</h1>
    <p className="checkout-note">{checkoutDemoCopy.notice}</p>
    <div className="cart-layout" data-view="checkout">
      {payment ? <section className="checkout-form stack" aria-labelledby="demo-card-title">
        <h2 id="demo-card-title">{checkoutDemoCopy.method}</h2>
        <p><CreditCardIcon className="icon" aria-hidden="true" /> {checkoutDemoCopy.card}</p>
        <p className="checkout-note">{checkoutDemoCopy.paymentNote}</p>
      </section> : <section className="checkout-form stack" aria-labelledby="demo-contact-title">
        <h2 id="demo-contact-title">{cartCopy.contactTitle}</h2>
        {fields.map(label => <label key={label}>{label}<input type="text" disabled /></label>)}
        <p className="checkout-note">{cartCopy.arrival} <Link href="/delivery">{deliveryTitle}</Link></p>
        <div className="cart-consent">
          <label><input type="checkbox" disabled />{cartCopy.consent}</label>
          <Link className="checkout-note" href="/consent">{consentCopy.shortTitle}</Link>
        </div>
      </section>}
      <aside className="cart-summary stack" aria-labelledby="demo-summary-title">
        <h2 id="demo-summary-title">{checkoutDemoCopy.summary}</h2>
        <p className="checkout-note">{checkoutDemoCopy.noCharge}</p>
        <div className="checkout-actions stack">
          {payment ? <button className="button button-black" type="button" disabled>{checkoutDemoCopy.pay}</button>
            : <Link className="button button-black" href="/payment">{checkoutDemoCopy.seePayment}</Link>}
        </div>
      </aside>
    </div>
    <nav className="cluster" aria-label={checkoutDemoCopy.statesTitle}>
      <p className="checkout-note">{checkoutDemoCopy.statesTitle}:</p>
      {checkoutDemoCopy.states.map(({ id, label }) => <Link className="checkout-demo-link" key={id} href={'/cart?preview=' + id}>{label}</Link>)}
    </nav>
  </section>;
}
