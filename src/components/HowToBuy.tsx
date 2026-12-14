'use client';

import { deliveryTitle, deliveryCopy } from '@/content/delivery';
import Link from 'next/link';
import { CubeIcon as Box, PaperAirplaneIcon as Send, ClockIcon as Clock, TruckIcon as Truck } from '@heroicons/react/24/outline';
import Breadcrumbs from './Breadcrumbs';

export default function HowToBuy({ onHome = false }: { onHome?: boolean }) {
  return <section id={onHome ? 'how-to-buy' : undefined}
    className={`wrapper section how-to-buy stack${onHome ? '' : ' page-section'}`}>
    {!onHome && <Breadcrumbs current={deliveryTitle} />}
    <div className="how-to-buy-intro prose">
      {!onHome && <h1 className="page-title">{deliveryTitle}</h1>}<h2 className="section-title">{deliveryCopy.orderTitle}</h2>
      <p>{deliveryCopy.intro}</p>
    </div>
    <ol className="how-to-buy-steps" aria-label={deliveryCopy.stepLabel}>
      <li className="how-to-buy-step stack">
        <span className="step-number" aria-hidden="true">1</span>
        <Box className="icon" aria-hidden="true" />
        <div className="prose"><h3>{deliveryCopy.choose}</h3>
          <p>{deliveryCopy.chooseStart}<Link href="/catalog">{deliveryCopy.catalogLink}</Link>{deliveryCopy.chooseOr}<Link href="/constructor">{deliveryCopy.constructorLink}</Link>{deliveryCopy.chooseEnd}</p></div>
      </li>
      <li className="how-to-buy-step stack">
        <span className="step-number" aria-hidden="true">2</span>
        <Send className="icon" aria-hidden="true" />
        <div className="prose"><h3>{deliveryCopy.order}</h3>
          <p>{deliveryCopy.orderStart}<Link href="/contacts#contact-form">{deliveryCopy.contactLink}</Link>{deliveryCopy.orderEnd}</p></div>
      </li>
      <li className="how-to-buy-step stack">
        <span className="step-number" aria-hidden="true">3</span>
        <Clock className="icon" aria-hidden="true" />
        <div className="prose"><h3>{deliveryCopy.wait}</h3>
          <p>{deliveryCopy.waitText}</p></div>
      </li>
      <li className="how-to-buy-step stack">
        <span className="step-number" aria-hidden="true">4</span>
        <Truck className="icon" aria-hidden="true" />
        <div className="prose"><h3>{deliveryCopy.pickup}</h3>
          <p>{deliveryCopy.pickupStart}<Link href="/contacts#delivery">{deliveryCopy.addressLink}</Link>{deliveryCopy.pickupEnd}</p></div>
      </li>
    </ol>
  </section>;
}
